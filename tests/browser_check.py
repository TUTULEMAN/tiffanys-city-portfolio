"""Headless browser regression check for the avatar/connect onboarding flows.

Runs against a static directory (default: repository root):
    python tests/browser_check.py [--root DIR] [--shots DIR]

Requires the Python playwright package with Chromium installed. Serves the page
on 127.0.0.1, blocks external requests (fonts), and checks the fixed flows at
desktop 1440x900 and mobile 390x844. Exits 1 if any check fails.
"""
import argparse
import functools
import http.server
import json
import math
import os
import re
import sys
import threading
import time
import traceback
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

STORAGE_KEY = "tiffanys-city.avatars.v1"
VIEWPORTS = {"desktop": {"width": 1440, "height": 900}, "mobile": {"width": 390, "height": 844}}
TIER_MARKERS = [
    "Infant", "Toddler", "Adolescent", "Young adult", "Elder", "Grounded reflex",
    "Verified tool-making", "Long-horizon planning", "Certified finite search",
    "Combinatorial construction", "Algorithm discovery", "Open formal proof",
    "Grounded lab campaign", "AGING_TIERS", "getAgingTier", "getAgentGateInput",
]

# Counters installed before any page script: WebGL context creations, avatar
# preview render calls and timing, and SVG innerHTML writes.
GL_COUNTERS = """
(() => {
  const NO_WEBGL = __NO_WEBGL__;
  const state = { contexts: 0, canvasEls: [], previewRenders: 0, previewRenderMs: 0, previewMaxMs: 0, svgWrites: 0,
    cityRenders: 0, cityRenderMs: 0, cityMaxMs: 0, frameLog: new Map(), frameOrder: [] };
  state.avatarContexts = () => state.canvasEls.filter((c) => c.id === 'avatar-3d-canvas').length;
  window.__gl = state;
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    if (NO_WEBGL && /webgl/i.test(String(type))) return null;
    const ctx = origGetContext.call(this, type, ...args);
    if (ctx && /webgl/i.test(String(type))) {
      state.contexts += 1;
      state.canvasEls.push(this);
    }
    return ctx;
  };
  const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  Object.defineProperty(Element.prototype, 'innerHTML', {
    configurable: true,
    get() { return desc.get.call(this); },
    set(v) {
      if (String(v).includes('<svg')) state.svgWrites += 1;
      desc.set.call(this, v);
    },
  });
  let threeValue;
  const wrapRenderer = (T) => {
    if (!T || !T.WebGLRenderer || T.WebGLRenderer.__fbWrapped) return;
    const Orig = T.WebGLRenderer;
    // three r147 assigns render() on each instance, so wrap the constructor.
    function Wrapped(...args) {
      const inst = new Orig(...args);
      const origRender = inst.render.bind(inst);
      inst.render = function (scene, camera) {
        const t0 = performance.now();
        const out = origRender(scene, camera);
        const dt = performance.now() - t0;
        if (inst.domElement && inst.domElement.id === 'avatar-3d-canvas') {
          state.previewRenders += 1;
          state.previewRenderMs += dt;
          if (dt > state.previewMaxMs) state.previewMaxMs = dt;
        } else if (inst.domElement && inst.domElement.id === 'city-canvas') {
          state.cityRenders += 1;
          state.cityRenderMs += dt;
          if (dt > state.cityMaxMs) state.cityMaxMs = dt;
          const frame = state.frameLog.get(window.__glTs);
          if (frame) {
            frame.renders += 1;
            frame.renderMs += dt;
            frame.calls = inst.info.render.calls;
            frame.tris = inst.info.render.triangles;
          }
        }
        return out;
      };
      return inst;
    }
    Wrapped.prototype = Orig.prototype;
    Object.setPrototypeOf(Wrapped, Orig);
    Wrapped.__fbWrapped = true;
    T.WebGLRenderer = Wrapped;
  };
  Object.defineProperty(window, 'THREE', {
    configurable: true,
    // The UMD build assigns an empty object first and fills it later, so wrap on read too.
    get() { try { wrapRenderer(threeValue); } catch (err) {} return threeValue; },
    set(v) { threeValue = v; try { wrapRenderer(v); } catch (err) {} },
  });
  // Per animation frame: JS time and what the city renderer drew in that frame.
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    return raf((ts) => {
      window.__glTs = ts;
      let e = state.frameLog.get(ts);
      if (!e) {
        e = { ts, js: 0, renders: 0, renderMs: 0, calls: 0, tris: 0 };
        state.frameLog.set(ts, e);
        state.frameOrder.push(ts);
      }
      const t0 = performance.now();
      try { cb(ts); } finally { e.js += performance.now() - t0; }
    });
  };
})();
"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class QuietServer(http.server.ThreadingHTTPServer):
    # Cold loads fetch many files at once; serve them in parallel with a deep accept queue.
    daemon_threads = True
    request_queue_size = 128


def serve(root):
    handler = functools.partial(QuietHandler, directory=str(root))
    httpd = QuietServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/index.html"


def new_page(browser, viewport, blocked_storage=False, no_webgl=False):
    context = browser.new_context(viewport=VIEWPORTS[viewport])
    page = context.new_page()
    page.set_default_timeout(15000)
    errors = []
    logs = []
    requests = []

    def on_console(msg):
        logs.append(msg.text)
        if msg.type == "error":
            errors.append(msg.text)

    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", on_console)
    page.on("request", lambda req: requests.append(req.url))
    # Block external requests (fonts) so runs are stable and offline.
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith("http://127.0.0.1")
               else route.abort())
    page.add_init_script(GL_COUNTERS.replace("__NO_WEBGL__", "true" if no_webgl else "false"))
    if blocked_storage:
        page.add_init_script("""
          Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get() { throw new DOMException('blocked', 'SecurityError'); }
          });
        """)
    return context, page, errors, logs, requests


def check(results, name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name, flush=True)
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)})


def click(page, selector):
    # Focus first, the same way a real mouse or keyboard click does.
    page.evaluate("(sel) => { const el = document.querySelector(sel); el.focus(); el.click(); }", selector)


def open_creator(page):
    click(page, "#avatar-open-btn")
    page.wait_for_selector("#avatar-modal:not([hidden])")


def toggle_interest(page, label):
    return page.evaluate("""(label) => {
      const btn = [...document.querySelectorAll('#interest-list .interest-btn')].find((b) => b.textContent === label);
      if (!btn) return false;
      btn.focus();
      btn.click();
      return true;
    }""", label)


def save_avatar(page, name, hair=None, new=False, interests=None):
    open_creator(page)
    if new:
        click(page, "#avatar-new-btn")
        page.wait_for_selector("#avatar-modal:not([hidden])")
    page.fill("#av-name", name)
    if hair:
        page.select_option("#av-hair-style", hair)
    for label in (interests or []):
        toggle_interest(page, label)
    click(page, "#avatar-save-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")


def active_in_modal(page, layer_id):
    return page.evaluate("""(layerId) => {
      const layer = document.getElementById(layerId);
      const a = document.activeElement;
      return Boolean(layer && a && layer.contains(a));
    }""", layer_id)


def click_if(page, selector):
    return page.evaluate("""(sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      el.focus();
      el.click();
      return true;
    }""", selector)


def layer_state(page, layer_id):
    return page.evaluate("""(id) => {
      const layer = document.getElementById(id);
      if (!layer) return null;
      const a = document.activeElement;
      const card = layer.querySelector('.onboarding-card, .record-drawer');
      const r = card ? card.getBoundingClientRect() : null;
      return {
        open: !layer.hidden,
        focusInside: Boolean(a && layer.contains(a)),
        activeId: a ? (a.id || a.tagName) : 'NONE',
        inert: Array.from(layer.parentElement.children).filter((el) => el !== layer).every((el) => el.inert),
        cardWidth: r ? Math.round(r.width) : 0,
        cardLeft: r ? Math.round(r.left) : 0,
        cardRight: r ? Math.round(r.right) : 0,
        cardTop: r ? Math.round(r.top) : 0,
        viewportW: window.innerWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    }""", layer_id)


def tab_trap_check(page, viewport, results, layer_id, opener_selector, forward=16, backward=4):
    # Enough Tabs to pass every control in the dialog; focus must stay inside.
    outside = 0
    for _ in range(forward):
        page.keyboard.press("Tab")
        if not active_in_modal(page, layer_id):
            outside += 1
    for _ in range(backward):
        page.keyboard.press("Shift+Tab")
        if not active_in_modal(page, layer_id):
            outside += 1
    check(results, f"{viewport}: focus stays in #{layer_id} after {forward} Tab + {backward} Shift+Tab",
          outside == 0, f"outside={outside}")

    inert = page.evaluate("""(layerId) => {
      const layer = document.getElementById(layerId);
      const siblings = Array.from(layer.parentElement.children).filter((el) => el !== layer);
      return {
        count: siblings.length,
        inert: siblings.filter((el) => el.inert).length,
        topbarInert: Boolean(document.getElementById('topbar').inert),
      };
    }""", layer_id)
    check(results, f"{viewport}: background is inert while #{layer_id} is open",
          inert["count"] > 0 and inert["inert"] == inert["count"] and inert["topbarInert"], inert)

    # Move focus out of the dialog (blur to body) and press Escape.
    page.evaluate("document.activeElement && document.activeElement.blur()")
    page.keyboard.press("Escape")
    closed = page.evaluate("(id) => document.getElementById(id).hidden", layer_id)
    check(results, f"{viewport}: Escape closes #{layer_id} after focus left it", closed, f"hidden={closed}")
    restored = page.evaluate("(sel) => document.activeElement === document.querySelector(sel)", opener_selector)
    check(results, f"{viewport}: Escape restores focus to {opener_selector}", restored,
          page.evaluate("document.activeElement && document.activeElement.id"))


def preview_cost_check(page, viewport, results):
    open_creator(page)
    live = page.evaluate("""() => {
      const canvas = document.getElementById('avatar-3d-canvas');
      const r = canvas ? canvas.getBoundingClientRect() : null;
      return {
        canvas: Boolean(canvas), w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0,
        mountHidden: document.getElementById('avatar-3d').hidden,
        fallbackHidden: document.getElementById('avatar-fallback').hidden,
        noteHidden: document.getElementById('avatar-preview-note').hidden,
        avatarContexts: window.__gl.avatarContexts(),
      };
    }""")
    check(results, f"{viewport}: 3D avatar preview canvas is present in the creator",
          live["canvas"] and live["w"] > 100 and live["h"] > 80 and not live["mountHidden"]
          and live["fallbackHidden"] and live["noteHidden"] and live["avatarContexts"] == 1, live)

    # Preview keeps rendering while the panel is open (1 second sample = frame cost).
    start = page.evaluate("({n: window.__gl.previewRenders, ms: window.__gl.previewRenderMs, t: performance.now()})")
    page.wait_for_timeout(1000)
    end = page.evaluate("({n: window.__gl.previewRenders, ms: window.__gl.previewRenderMs, t: performance.now(), max: window.__gl.previewMaxMs})")
    frames = end["n"] - start["n"]
    elapsed = (end["t"] - start["t"]) / 1000
    mean_ms = (end["ms"] - start["ms"]) / frames if frames else -1
    fps = frames / elapsed if elapsed else 0
    cost = {"frames": frames, "seconds": round(elapsed, 2), "fps": round(fps, 1),
            "meanFrameMs": round(mean_ms, 3), "maxFrameMs": round(end["max"], 3)}
    check(results, f"{viewport}: 3D preview renders live within the 16.7 ms frame budget",
          frames >= 15 and 0 < mean_ms < 16.7, cost)

    # 100 interest taps and 100 name events write 0 SVGs (WebGL preview path).
    page.evaluate("window.__gl.svgWrites = 0;")
    interest_events = page.evaluate("""() => {
      const btn = document.querySelector('#interest-list .interest-btn');
      const t0 = performance.now();
      for (let i = 0; i < 100; i++) btn.click();
      return { ms: Math.round(performance.now() - t0), svgWrites: window.__gl.svgWrites,
               pressed: btn.getAttribute('aria-pressed'),
               status: document.getElementById('interest-status').textContent };
    }""")
    check(results, f"{viewport}: 100 interest taps write 0 SVGs",
          interest_events["svgWrites"] == 0 and interest_events["pressed"] == "false"
          and interest_events["status"] == "0 of 6 chosen", interest_events)

    page.evaluate("window.__gl.svgWrites = 0;")
    name_events = page.evaluate("""() => {
      const input = document.getElementById('av-name');
      for (let i = 0; i < 100; i++) {
        input.value = 'Marina' + i;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return { svgWrites: window.__gl.svgWrites };
    }""")
    check(results, f"{viewport}: 100 name events write 0 SVGs", name_events["svgWrites"] == 0, name_events)

    before = page.evaluate("window.__gl.previewRenders")
    page.select_option("#av-hair-style", "curly")
    page.select_option("#av-skin", "espresso")
    page.wait_for_timeout(120)
    after = page.evaluate("({renders: window.__gl.previewRenders, svgWrites: window.__gl.svgWrites, avatarContexts: window.__gl.avatarContexts()})")
    check(results, f"{viewport}: design changes update the live 3D preview with no new renderer or SVG writes",
          after["renders"] > before and after["avatarContexts"] == 1 and after["svgWrites"] == 0,
          {"rendersBefore": before, **after})

    click(page, "#avatar-cancel-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")
    page.evaluate("window.__gl.previewRenders = 0")
    page.wait_for_timeout(500)
    stopped = page.evaluate("window.__gl.previewRenders")
    check(results, f"{viewport}: 3D preview stops rendering when the panel is closed", stopped == 0,
          f"previewRendersAfterClose={stopped}")
    open_creator(page)
    reused = page.evaluate("({renders: window.__gl.previewRenders, avatarContexts: window.__gl.avatarContexts()})")
    check(results, f"{viewport}: reopening the panel reuses the same renderer", reused["avatarContexts"] == 1, reused)
    return cost


def interest_checks(page, viewport, results, shots):
    page.evaluate("localStorage.clear()")
    page.reload(wait_until="load")
    page.wait_for_timeout(300)
    open_creator(page)
    initial = page.evaluate("""() => {
      const btns = [...document.querySelectorAll('#interest-list .interest-btn')];
      const line = document.querySelector('.avatar-interests-line');
      return {
        count: btns.length, labels: btns.map((b) => b.textContent),
        allPressedAttr: btns.every((b) => b.getAttribute('aria-pressed') === 'false'),
        status: document.getElementById('interest-status').textContent,
        line: line ? line.textContent.trim() : '',
        rangeInputs: document.querySelectorAll('input[type="range"]').length,
        sliders: document.querySelectorAll('.avatar-traits, .avatar-trait, [data-trait]').length,
      };
    }""")
    check(results, f"{viewport}: creator has 12 interest toggle buttons and no sliders",
          initial["count"] == 12 and initial["allPressedAttr"] and initial["status"] == "0 of 6 chosen"
          and initial["rangeInputs"] == 0 and initial["sliders"] == 0, initial)
    check(results, f"{viewport}: creator says picks decide what the avatar learns and the limit is 6",
          "decide what your avatar learns to do" in initial["line"] and "6" in initial["line"], initial["line"])

    # Keyboard toggling with Space and Enter on the same button.
    page.evaluate("document.querySelector('#interest-list .interest-btn').focus()")
    page.keyboard.press("Space")
    kb1 = page.evaluate("""() => {
      const b = document.querySelector('#interest-list .interest-btn');
      return { pressed: b.getAttribute('aria-pressed'), status: document.getElementById('interest-status').textContent,
               focused: document.activeElement === b };
    }""")
    page.keyboard.press("Enter")
    kb2 = page.evaluate("""() => {
      const b = document.querySelector('#interest-list .interest-btn');
      return { pressed: b.getAttribute('aria-pressed'), status: document.getElementById('interest-status').textContent,
               focused: document.activeElement === b };
    }""")
    check(results, f"{viewport}: interest buttons toggle with Space and Enter and keep focus",
          kb1["pressed"] == "true" and kb1["status"] == "1 of 6 chosen" and kb1["focused"]
          and kb2["pressed"] == "false" and kb2["status"] == "0 of 6 chosen" and kb2["focused"],
          {"space": kb1, "enter": kb2})

    # Cap at 6: pick six, the 7th tap does nothing and says the limit is reached.
    cap = page.evaluate("""() => {
      const btns = [...document.querySelectorAll('#interest-list .interest-btn')];
      const pressed = () => btns.filter((b) => b.getAttribute('aria-pressed') === 'true');
      for (let i = 0; i < 6; i++) btns[i].click();
      const afterSix = { count: pressed().length, status: document.getElementById('interest-status').textContent };
      btns[6].focus();
      btns[6].click();
      const afterSeven = { seventhPressed: btns[6].getAttribute('aria-pressed'), count: pressed().length,
                           status: document.getElementById('interest-status').textContent,
                           limitClass: document.getElementById('interest-status').classList.contains('is-limit'),
                           focused: document.activeElement === btns[6] };
      btns[5].click();
      const afterDrop = { count: pressed().length, status: document.getElementById('interest-status').textContent };
      btns[6].click();
      const afterSwap = { seventhPressed: btns[6].getAttribute('aria-pressed'), count: pressed().length,
                          status: document.getElementById('interest-status').textContent };
      return { afterSix, afterSeven, afterDrop, afterSwap };
    }""")
    check(results, f"{viewport}: interest cap is 6 and the 7th tap does nothing but says the limit",
          cap["afterSix"]["count"] == 6 and cap["afterSix"]["status"] == "6 of 6 chosen"
          and cap["afterSeven"]["seventhPressed"] == "false" and cap["afterSeven"]["count"] == 6
          and "Limit reached" in cap["afterSeven"]["status"] and cap["afterSeven"]["limitClass"], cap)
    check(results, f"{viewport}: removing one pick frees a slot for another",
          cap["afterDrop"]["count"] == 5 and cap["afterDrop"]["status"] == "5 of 6 chosen"
          and cap["afterSwap"]["seventhPressed"] == "true" and cap["afterSwap"]["count"] == 6, cap)
    page.evaluate("document.querySelector('.avatar-interests').scrollIntoView({ block: 'center' })")
    page.wait_for_timeout(80)
    page.screenshot(path=str(shots / f"{viewport}-04b-creator-interests.png"))

    page.fill("#av-name", "Marina")
    click(page, "#avatar-save-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")
    stored = page.evaluate("(key) => JSON.parse(localStorage.getItem(key)).avatars[0]", STORAGE_KEY)
    check(results, f"{viewport}: saved record keeps interests plainly as ids (max 6, no old personality field)",
          isinstance(stored.get("interests"), list) and len(stored["interests"]) == 6
          and stored["interests"][0] == "building" and "personality" not in stored
          and all(isinstance(item, str) for item in stored["interests"]), stored.get("interests"))

    open_creator(page)
    click(page, "#open-id-card-btn")
    page.wait_for_timeout(120)
    card_text = page.evaluate("document.getElementById('id-card-body').textContent")
    check(results, f"{viewport}: ID card shows the chosen interests",
          "Interests" in card_text and "Building" in card_text and "Music" in card_text, card_text[:300])
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)
    click(page, "#open-certificate-btn")
    page.wait_for_timeout(120)
    cert = page.evaluate("""() => {
      const body = document.getElementById('certificate-body');
      const row = [...body.querySelectorAll('.certificate-row')].find((r) => r.querySelector('dt').textContent === 'Interests');
      return { labels: [...body.querySelectorAll('dt')].map((n) => n.textContent),
               interests: row ? row.querySelector('dd').textContent : '' };
    }""")
    check(results, f"{viewport}: birth certificate shows the chosen interests",
          "Interests" in cert["labels"] and "Building" in cert["interests"] and "Music" in cert["interests"], cert)
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)
    page.keyboard.press("Escape")
    page.wait_for_selector("#avatar-modal", state="hidden")


def run_flow_checks(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(300)

    # 1. Fresh state: one combined top-left button; sky nav button gone.
    fresh = page.evaluate("""() => {
      const bar = document.getElementById('onboarding-bar');
      const open = document.getElementById('avatar-open-btn');
      const r = open.getBoundingClientRect();
      const visible = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
      return {
        barButtons: bar ? bar.querySelectorAll('button').length : 0,
        text: open.textContent.trim(),
        visible: visible(open),
        left: Math.round(r.left), top: Math.round(r.top),
        inLeftHalf: r.left < window.innerWidth / 2 && r.top < 160,
        oldControls: ['agent-connect-btn', 'back-to-sky-btn', 'connect-modal', 'connect-close-btn']
          .filter((id) => document.getElementById(id)),
        newVisible: visible(document.getElementById('avatar-new-btn')),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    }""")
    check(results, f"{viewport}: fresh load shows one combined top-left button in plain words",
          fresh["barButtons"] == 1 and fresh["text"] == "Create avatar & connect agent" and fresh["visible"]
          and fresh["inLeftHalf"] and not fresh["overflow"], fresh)
    check(results, f"{viewport}: no old connect button, no sky nav button, new-avatar hidden on fresh load",
          not fresh["oldControls"] and not fresh["newVisible"], fresh["oldControls"])
    page.screenshot(path=str(shots / f"{viewport}-01-fresh.png"))

    # 2. Focus trap + Escape on the combined panel (avatar view).
    open_creator(page)
    tab_trap_check(page, viewport, results, "avatar-modal", "#avatar-open-btn", 20, 4)

    # 3. The same panel switches to the connect job; trap + Escape works there too.
    open_creator(page)
    click(page, "#panel-connect-btn")
    page.wait_for_selector("#connect-panel:not([hidden])")
    switched = page.evaluate("""() => ({
      avatarHidden: document.getElementById('avatar-panel').hidden,
      connectHidden: document.getElementById('connect-panel').hidden,
      title: document.getElementById('avatar-modal-title').textContent,
      avatarPressed: document.getElementById('panel-avatar-btn').getAttribute('aria-pressed'),
      connectPressed: document.getElementById('panel-connect-btn').getAttribute('aria-pressed'),
    })""")
    check(results, f"{viewport}: one panel holds both jobs and the switch shows the connect job",
          switched["avatarHidden"] and not switched["connectHidden"] and switched["title"] == "Connect your agent"
          and switched["avatarPressed"] == "false" and switched["connectPressed"] == "true", switched)
    tab_trap_check(page, viewport, results, "avatar-modal", "#avatar-open-btn", 8, 3)

    # 4. Connect -> avatar view -> Enter to continue; Cancel restores focus to the combined button.
    open_creator(page)
    click(page, "#panel-connect-btn")
    page.wait_for_selector("#connect-panel:not([hidden])")
    page.check("#connect-understand")
    click(page, "#connect-continue-btn")
    page.wait_for_selector("#connect-step-account:not([hidden])")
    click(page, '[data-provider="github"]')
    page.fill("#connect-name", "Pico")
    page.press("#connect-name", "Enter")
    entered = page.evaluate("""() => ({
      modalOpen: !document.getElementById('avatar-modal').hidden,
      avatarShown: !document.getElementById('avatar-panel').hidden,
      connectHidden: document.getElementById('connect-panel').hidden,
      name: document.getElementById('av-name').value,
      provider: document.getElementById('av-provider-line').textContent,
    })""")
    check(results, f"{viewport}: Enter in connect name opens the avatar view with the name",
          entered["modalOpen"] and entered["avatarShown"] and entered["connectHidden"] and entered["name"] == "Pico"
          and "GitHub" in entered["provider"] and "demo" not in entered["provider"].lower(), entered)
    page.screenshot(path=str(shots / f"{viewport}-02-creator-from-connect.png"))
    click(page, "#avatar-cancel-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")
    focus_after_cancel = page.evaluate("document.activeElement && document.activeElement.id")
    check(results, f"{viewport}: Cancel closes the panel and returns focus to the combined button",
          focus_after_cancel == "avatar-open-btn", focus_after_cancel)
    check(results, f"{viewport}: background is not inert after closing the panel",
          page.evaluate("!document.getElementById('topbar').inert && document.getElementById('avatar-modal').hidden"))

    # 5. Connect -> avatar view -> save restores focus to the combined button.
    open_creator(page)
    click(page, "#panel-connect-btn")
    page.check("#connect-understand")
    click(page, "#connect-continue-btn")
    click(page, '[data-provider="google"]')
    page.fill("#connect-name", "Marina")
    click(page, "#connect-next-btn")
    page.wait_for_selector("#avatar-panel:not([hidden])")
    click(page, "#avatar-save-btn")
    try:
        page.wait_for_selector("#avatar-modal", state="hidden")
    except Exception as err:
        diag = page.evaluate("""() => ({
          error: document.getElementById('avatar-error').textContent,
          errorHidden: document.getElementById('avatar-error').hidden,
          name: document.getElementById('av-name').value,
          title: document.getElementById('avatar-modal-title').textContent,
          avatarPanelHidden: document.getElementById('avatar-panel').hidden,
          store: localStorage.getItem('tiffanys-city.avatars.v1'),
        })""")
        raise AssertionError(f"avatar panel did not close after save: {diag} errors={errors[-3:]} id={err}") from err
    focus_after_save = page.evaluate("document.activeElement && document.activeElement.id")
    check(results, f"{viewport}: Save after connect->avatar returns focus to the combined button",
          focus_after_save == "avatar-open-btn", focus_after_save)

    # 6. After the first avatar: name on the button; + New avatar and connect job live in the panel.
    after_first = page.evaluate("""() => {
      const open = document.getElementById('avatar-open-btn');
      const r = open.getBoundingClientRect();
      return { openText: open.textContent, visible: r.width > 0 && r.height > 0,
               newInBar: Boolean(document.querySelector('#onboarding-bar #avatar-new-btn')),
               overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }""")
    check(results, f"{viewport}: saved avatar name is on the combined button and + New avatar left the bar",
          after_first["openText"] == "Marina" and after_first["visible"] and not after_first["newInBar"]
          and not after_first["overflow"], after_first)
    open_creator(page)
    edit_actions = page.evaluate("""() => {
      const vis = (id) => { const el = document.getElementById(id); const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      return { newBtn: vis('avatar-new-btn'), panelConnect: vis('panel-connect-btn'),
               newHidden: document.getElementById('avatar-new-btn').hidden };
    }""")
    check(results, f"{viewport}: + New avatar and the connect job are inside the one panel",
          edit_actions["newBtn"] and edit_actions["panelConnect"] and not edit_actions["newHidden"], edit_actions)

    # 7. Cost note: one element, shown before adding an extra avatar, absent for existing edit.
    cost_existing = page.evaluate("document.getElementById('cost-note').hidden")
    click(page, "#avatar-new-btn")
    cost = page.evaluate("""() => {
      const note = document.getElementById('cost-note');
      return {
        notes: document.querySelectorAll('#cost-note').length,
        visible: Boolean(note && !note.hidden),
        inModal: Boolean(note && document.getElementById('avatar-modal').contains(note)),
        text: note ? note.textContent.trim() : '',
      };
    }""")
    check(results, f"{viewport}: single cost note shows only for a new extra avatar",
          cost_existing and cost["notes"] == 1 and cost["visible"] and cost["inModal"]
          and "Each extra avatar costs" in cost["text"], cost)
    click(page, "#avatar-cancel-btn")

    # 8. Add a second avatar with interests, then switch with a chip: active changes immediately.
    save_avatar(page, "Pico", hair="curly", new=True, interests=["Music", "Art"])
    saved = page.evaluate("""(key) => {
      const s = JSON.parse(localStorage.getItem(key));
      return { names: s.avatars.map((a) => a.design.name), activeId: s.activeId,
               topbar: document.getElementById('avatar-open-btn').textContent,
               interests: s.avatars.map((a) => a.interests) };
    }""", STORAGE_KEY)
    check(results, f"{viewport}: second avatar saved and active with its interest picks",
          saved["names"] == ["Marina", "Pico"] and saved["topbar"] == "Pico"
          and saved["interests"][1] == ["music", "art"] and saved["interests"][0] == [], saved)

    open_creator(page)
    page.evaluate("() => { const el = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina'); el.focus(); el.click(); }")
    switched_avatar = page.evaluate("""(key) => {
      const s = JSON.parse(localStorage.getItem(key));
      const chip = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina');
      const active = s.avatars.find((a) => a.id === s.activeId);
      return {
        topbar: document.getElementById('avatar-open-btn').textContent,
        storedActive: active && active.design.name,
        pressed: chip && chip.getAttribute('aria-pressed'),
        formName: document.getElementById('av-name').value,
      };
    }""", STORAGE_KEY)
    check(results, f"{viewport}: clicking an avatar chip switches the active avatar immediately",
          switched_avatar["topbar"] == "Marina" and switched_avatar["storedActive"] == "Marina"
          and switched_avatar["pressed"] == "true" and switched_avatar["formName"] == "Marina", switched_avatar)
    chip_focus = page.evaluate("""() => {
      const a = document.activeElement;
      const chip = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina');
      const modal = document.getElementById('avatar-modal');
      return { tag: a ? a.tagName : 'NONE', text: a ? a.textContent : '', isChip: a === chip,
               inside: Boolean(a && modal.contains(a)) };
    }""")
    check(results, f"{viewport}: chip switch keeps focus on the chosen chip (D-1)",
          chip_focus["isChip"] and chip_focus["inside"] and chip_focus["text"] == "Marina", chip_focus)
    outside_after_switch = 0
    for _ in range(10):
        page.keyboard.press("Tab")
        if not active_in_modal(page, "avatar-modal"):
            outside_after_switch += 1
    check(results, f"{viewport}: Tab after chip switch stays inside #avatar-modal (D-1)",
          outside_after_switch == 0, f"outside={outside_after_switch}")
    click(page, "#avatar-close-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")
    check(results, f"{viewport}: switched avatar stays active after closing the panel",
          page.evaluate("document.getElementById('avatar-open-btn').textContent") == "Marina",
          page.evaluate("document.getElementById('avatar-open-btn').textContent"))

    # 9. No per-open click listener churn (delegated switcher and interest list).
    churn = page.evaluate("""() => {
      let adds = 0;
      const orig = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...rest) {
        if (type === 'click') adds += 1;
        return orig.call(this, type, ...rest);
      };
      for (let i = 0; i < 10; i++) {
        document.getElementById('avatar-open-btn').click();
        document.getElementById('avatar-close-btn').click();
      }
      EventTarget.prototype.addEventListener = orig;
      return adds;
    }""")
    check(results, f"{viewport}: 10 open/close cycles add no click listeners", churn == 0,
          f"clickListenersAdded={churn}")

    # 10. Same single cost note in the connect account step for an extra avatar.
    open_creator(page)
    click(page, "#panel-connect-btn")
    page.wait_for_selector("#connect-panel:not([hidden])")
    page.check("#connect-understand")
    click(page, "#connect-continue-btn")
    page.wait_for_selector("#connect-step-account:not([hidden])")
    connect_cost = page.evaluate("""() => {
      const note = document.getElementById('cost-note');
      return {
        visible: Boolean(note && !note.hidden),
        inConnect: Boolean(note && document.getElementById('connect-panel').contains(note)),
        notes: document.querySelectorAll('#cost-note').length,
      };
    }""")
    check(results, f"{viewport}: same single cost note appears in connect account step for extra avatar",
          connect_cost["visible"] and connect_cost["inConnect"] and connect_cost["notes"] == 1, connect_cost)
    page.screenshot(path=str(shots / f"{viewport}-03-connect-account.png"))
    click(page, "#avatar-close-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")

    # 11. Fresh creator: 3D preview live, frame cost, 0 SVG writes, then interest cap + records.
    page.evaluate("localStorage.clear()")
    page.reload(wait_until="load")
    page.wait_for_timeout(300)
    cost = preview_cost_check(page, viewport, results)
    page.screenshot(path=str(shots / f"{viewport}-04-creator-3d.png"))
    interest_checks(page, viewport, results, shots)

    # Page errors so far (ignore failed external font requests blocked on purpose).
    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
    check(results, f"{viewport}: no page errors in the onboarding flows", not real_errors, real_errors)
    context.close()
    return cost


def run_blocked_storage(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport, blocked_storage=True)
    page.goto(url, wait_until="load", timeout=30000)
    state = page.evaluate("""() => ({
      openVisible: document.getElementById('avatar-open-btn').getBoundingClientRect().width > 0,
    })""")
    check(results, f"{viewport}: blocked localStorage still shows the combined button", state["openVisible"], state)
    click(page, "#avatar-open-btn")
    opened = page.evaluate("!document.getElementById('avatar-modal').hidden")
    check(results, f"{viewport}: blocked localStorage still opens the creator", opened, opened)
    message = {"open": opened, "hidden": True, "text": ""}
    if opened:
        page.fill("#av-name", "NoStore")
        click(page, "#avatar-save-btn")
        message = page.evaluate("""() => {
          const err = document.getElementById('avatar-error');
          return { open: !document.getElementById('avatar-modal').hidden, hidden: err.hidden, text: err.textContent };
        }""")
    check(results, f"{viewport}: blocked localStorage shows a clear save message",
          message["open"] and not message["hidden"] and "storage" in message["text"].lower()
          and "before" not in message["text"], message)
    page.screenshot(path=str(shots / f"{viewport}-05-blocked-storage.png"))
    click(page, "#avatar-cancel-btn")
    click(page, "#avatar-open-btn")
    click(page, "#panel-connect-btn")
    connect_open = page.evaluate("!document.getElementById('avatar-modal').hidden && !document.getElementById('connect-panel').hidden")
    check(results, f"{viewport}: blocked localStorage still opens the connect job in the panel", connect_open, connect_open)
    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
    check(results, f"{viewport}: blocked localStorage does not throw page errors", not real_errors, real_errors)
    context.close()


def sheet_state(page):
    return page.evaluate("""() => {
      const sheet = document.getElementById('detail-sheet');
      return {
        open: sheet.classList.contains('is-open'),
        bookOpen: sheet.classList.contains('is-book-open'),
        aria: sheet.getAttribute('aria-hidden'),
        title: document.getElementById('detail-title').textContent,
      };
    }""")


def wait_sheet(page, open_expected=True, timeout_ms=8000):
    deadline = time.time() + timeout_ms / 1000
    state = sheet_state(page)
    while time.time() < deadline:
        if state["open"] == open_expected and (state["aria"] == "false") == open_expected:
            return state
        page.wait_for_timeout(200)
        state = sheet_state(page)
    return state


def run_city_checks(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(600)
    phase0 = page.evaluate("document.getElementById('viewport').dataset.phase")
    # Enter the city the same way a visitor does: Enter on the sky scene.
    page.keyboard.press("Enter")
    entered = False
    for _ in range(40):
        page.wait_for_timeout(250)
        phase = page.evaluate("document.getElementById('viewport').dataset.phase")
        if phase in ("diving", "city"):
            entered = True
        if phase == "city":
            break
    phase = page.evaluate("document.getElementById('viewport').dataset.phase")
    check(results, f"{viewport}: city entry still works", entered and phase == "city", f"{phase0} -> {phase}")
    if viewport == "desktop":
        page.wait_for_timeout(800)
        page.mouse.click(850, 450)
        state = wait_sheet(page, True, 90000)
        check(results, f"{viewport}: building click opens the field notebook",
              state["open"] and state["aria"] == "false" and bool(state["title"].strip())
              and state["title"] != "Cedar Lakehouse Study", state)
        page.screenshot(path=str(shots / f"{viewport}-06-city-notebook.png"))
    # Close any open notebook, then use the property search.
    page.keyboard.press("Escape")
    closed = wait_sheet(page, False, 3000)
    check(results, f"{viewport}: Escape closes the field notebook", not closed["open"] and closed["aria"] == "true", closed)
    page.evaluate("""() => {
      const input = document.getElementById('property-search');
      input.focus();
      input.value = 'A1';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }""")
    search_state = wait_sheet(page, True, 90000)
    search = page.evaluate("""() => (document.getElementById('search-results') || {}).textContent || ''""")
    check(results, f"{viewport}: property search A1 opens Cedar Lakehouse Study in the notebook",
          search_state["open"] and search_state["aria"] == "false"
          and search_state["title"] == "Cedar Lakehouse Study" and "Cedar Lakehouse Study" in search,
          {**search_state, "results": search[:80]})

    # Sky control now lives in the timeline drawer and still returns to the sky.
    click(page, "#timeline-btn")
    page.wait_for_selector("#timeline-sheet.is-open")
    page.wait_for_timeout(700)  # let the drawer slide-in transition finish
    sky_btn = page.evaluate("""() => {
      const b = document.getElementById('sky-return-btn');
      const r = b ? b.getBoundingClientRect() : null;
      const inView = Boolean(r && r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= window.innerWidth
        && r.top >= 0 && r.bottom <= window.innerHeight);
      return { exists: Boolean(b), visible: Boolean(r && r.width > 0 && r.height > 0), inView,
               inTimeline: Boolean(b && document.getElementById('timeline-sheet').contains(b)),
               text: b ? b.textContent.trim() : '' };
    }""")
    check(results, f"{viewport}: sky control lives in the timeline drawer in plain words and on screen",
          sky_btn["exists"] and sky_btn["visible"] and sky_btn["inView"] and sky_btn["inTimeline"]
          and "sky" in sky_btn["text"].lower(), sky_btn)
    page.screenshot(path=str(shots / f"{viewport}-11-timeline-sky.png"))
    click(page, "#sky-return-btn")
    returned = "?"
    # The sky scene settles on phase 'sky' then 'intro' (the resting sky phase).
    for _ in range(80):
        page.wait_for_timeout(250)
        returned = page.evaluate("document.getElementById('viewport').dataset.phase")
        if returned in ("sky", "intro"):
            break
    timeline_closed = page.evaluate("!document.getElementById('timeline-sheet').classList.contains('is-open')")
    check(results, f"{viewport}: Return to sky in the timeline returns to the sky phase",
          returned in ("sky", "intro") and timeline_closed, f"phase={returned} timelineClosed={timeline_closed}")
    check(results, f"{viewport}: city checks have no page errors",
          not [e for e in errors if "ERR_FAILED" not in e and "net::" not in e], errors)
    context.close()


def run_records_checks(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(300)

    # Two stored avatars: Marina with picks from the main button, Pico without picks.
    save_avatar(page, "Marina", interests=["Teaching", "Research"])
    save_avatar(page, "Pico", hair="curly", new=True)
    open_creator(page)

    # D-1: switch to Marina with the keyboard. Focus must land on that chip.
    page.evaluate("""() => {
      const chip = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina');
      if (chip) chip.focus();
    }""")
    page.keyboard.press("Enter")
    page.wait_for_timeout(80)
    keyboard_switch = page.evaluate("""() => {
      const a = document.activeElement;
      const chip = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina');
      return { isChip: a === chip, tag: a ? a.tagName : 'NONE', text: a ? a.textContent : '',
               pressed: chip ? chip.getAttribute('aria-pressed') : null,
               topbar: document.getElementById('avatar-open-btn').textContent };
    }""")
    check(results, f"{viewport}: Enter on a chip switches avatar and focus lands on that chip (D-1)",
          keyboard_switch["isChip"] and keyboard_switch["pressed"] == "true"
          and keyboard_switch["topbar"] == "Marina", keyboard_switch)

    record_buttons = page.evaluate("""() => {
      const bar = document.getElementById('record-actions');
      const vis = (id) => { const el = document.getElementById(id); if (!el) return false;
        const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      return { bar: Boolean(bar && !bar.hidden), id: vis('open-id-card-btn'),
               cert: vis('open-certificate-btn'), tree: vis('open-tree-btn') };
    }""")
    check(results, f"{viewport}: existing avatar shows ID card, birth certificate and relationships buttons",
          all(record_buttons.values()), record_buttons)

    stored = page.evaluate("(key) => JSON.parse(localStorage.getItem(key))", STORAGE_KEY)
    marina = next((a for a in stored["avatars"] if a["design"]["name"] == "Marina"), None)
    pico = next((a for a in stored["avatars"] if a["design"]["name"] == "Pico"), None)
    check(results, f"{viewport}: picks are stored as plain ids and Pico has none",
          marina is not None and marina.get("interests") == ["teaching", "research"]
          and pico is not None and pico.get("interests") == [], {"marina": marina and marina.get("interests"), "pico": pico and pico.get("interests")})
    dob = None
    if marina and marina.get("createdAt"):
        when = datetime.fromisoformat(marina["createdAt"].replace("Z", "+00:00")).astimezone(timezone.utc)
        dob = f"{when.day} {when.strftime('%B')} {when.year}"

    # --- ID card drawer ---
    clicked = click_if(page, "#open-id-card-btn")
    page.wait_for_timeout(100)
    state = layer_state(page, "id-card-modal")
    text = page.evaluate("""() => {
      const body = document.getElementById('id-card-body');
      return body ? body.textContent : '';
    }""")
    check(results, f"{viewport}: ID card drawer opens from the avatar and fits the viewport",
          bool(clicked and state and state["open"] and state["focusInside"] and state["inert"]
               and not state["overflow"] and state["cardLeft"] >= 0
               and state["cardRight"] <= state["viewportW"] + 1
               and 0 < state["cardWidth"] <= state["viewportW"]), state)
    check(results, f"{viewport}: ID card shows name, derived DOB, provider, design, picks and issued city",
          "Marina" in text and dob is not None and dob in text and "Not connected (local only)" in text
          and "Sand tee" in text and "Tiffany's City" in text and "Issued in" in text
          and "Interests" in text and "Teaching, Research" in text,
          {"dob": dob, "text": text[:300]})
    page.screenshot(path=str(shots / f"{viewport}-07-id-card.png"))
    outside = 0
    for key in (["Tab"] * 5 + ["Shift+Tab"] * 3):
        page.keyboard.press(key)
        if not active_in_modal(page, "id-card-modal"):
            outside += 1
    check(results, f"{viewport}: focus stays in the ID card drawer (Tab/Shift+Tab)", outside == 0, f"outside={outside}")
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)
    after = page.evaluate("""() => {
      const cardLayer = document.getElementById('id-card-modal');
      return {
        idHidden: !cardLayer || cardLayer.hidden,
        avatarHidden: document.getElementById('avatar-modal').hidden,
        focus: document.activeElement ? document.activeElement.id : 'NONE',
        inert: document.getElementById('topbar').inert,
      };
    }""")
    check(results, f"{viewport}: Escape closes the ID card and returns focus to its button",
          after["idHidden"] and not after["avatarHidden"] and after["focus"] == "open-id-card-btn"
          and not after["inert"], after)

    # --- Birth certificate scroll ---
    click_if(page, "#open-certificate-btn")
    page.wait_for_timeout(100)
    cert_state = layer_state(page, "certificate-modal")
    cert = page.evaluate("""() => {
      const body = document.getElementById('certificate-body');
      return {
        scroll: Boolean(document.querySelector('.certificate-scroll')),
        rolls: document.querySelectorAll('.certificate-roll').length,
        labels: body ? [...body.querySelectorAll('dt')].map((n) => n.textContent) : [],
        text: body ? body.textContent : '',
      };
    }""")
    check(results, f"{viewport}: birth certificate opens as a scroll and fits the viewport",
          bool(cert_state and cert_state["open"] and cert_state["focusInside"] and cert_state["inert"]
               and not cert_state["overflow"] and cert_state["cardLeft"] >= 0
               and cert_state["cardRight"] <= cert_state["viewportW"] + 1
               and 0 < cert_state["cardWidth"] <= cert_state["viewportW"]
               and cert["scroll"] and cert["rolls"] == 2), {**cert_state, "scroll": cert["scroll"], "rolls": cert["rolls"]})
    expected_labels = ["Name", "Date of birth", "Stage", "Proportions", "Provider", "Interests", "Record ID"]
    check(results, f"{viewport}: birth certificate lists name, DOB, stage, proportions, provider, picks and record id",
          cert["labels"] == expected_labels and "Marina" in cert["text"] and dob is not None and dob in cert["text"]
          and "Baby" in cert["text"] and "×1.55" in cert["text"] and "×0.62" in cert["text"]
          and "×1.35" in cert["text"] and "×0.70" in cert["text"]
          and "Not connected (local only)" in cert["text"] and "Teaching, Research" in cert["text"]
          and marina is not None and marina["id"] in cert["text"],
          {"labels": cert["labels"], "text": cert["text"][:300]})
    page.screenshot(path=str(shots / f"{viewport}-08-birth-certificate.png"))
    outside = 0
    for key in (["Tab"] * 4 + ["Shift+Tab"] * 2):
        page.keyboard.press(key)
        if not active_in_modal(page, "certificate-modal"):
            outside += 1
    check(results, f"{viewport}: focus stays in the birth certificate", outside == 0, f"outside={outside}")
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)
    after_cert = page.evaluate("""() => {
      const certLayer = document.getElementById('certificate-modal');
      return {
        hidden: !certLayer || certLayer.hidden,
        avatarHidden: document.getElementById('avatar-modal').hidden,
        focus: document.activeElement ? document.activeElement.id : 'NONE',
      };
    }""")
    check(results, f"{viewport}: Escape closes the birth certificate and returns focus to its button",
          after_cert["hidden"] and not after_cert["avatarHidden"] and after_cert["focus"] == "open-certificate-btn",
          after_cert)

    # --- Relationship tree ---
    click_if(page, "#open-tree-btn")
    page.wait_for_timeout(100)
    tree_state = layer_state(page, "relationship-modal")
    tree = page.evaluate("""() => {
      const body = document.getElementById('relationship-body');
      const note = document.getElementById('relationship-note');
      return {
        cards: body ? body.querySelectorAll('.rel-card').length : 0,
        unknown: body ? body.querySelectorAll('.rel-fact.is-unknown').length : 0,
        knownLinks: body ? body.querySelectorAll('.rel-children').length : 0,
        text: body ? body.textContent : '',
        note: note ? note.textContent : '',
      };
    }""")
    check(results, f"{viewport}: relationship tree shows both avatars and marks unstored links not known",
          bool(tree_state and tree_state["open"] and tree_state["focusInside"] and tree_state["inert"]
               and not tree_state["overflow"] and tree_state["cardLeft"] >= 0
               and tree_state["cardRight"] <= tree_state["viewportW"] + 1)
          and tree["cards"] == 2 and tree["unknown"] == 6 and tree["knownLinks"] == 0
          and "Marina" in tree["text"] and "Pico" in tree["text"]
          and tree["text"].count("Not known") == 6
          and "No creator, parent or caregiver links are stored" in tree["note"],
          {**(tree_state or {}), **{k: tree[k] for k in ("cards", "unknown", "knownLinks", "note")}})
    page.screenshot(path=str(shots / f"{viewport}-09-relationships.png"))
    outside = 0
    for key in (["Tab"] * 4 + ["Shift+Tab"] * 2):
        page.keyboard.press(key)
        if not active_in_modal(page, "relationship-modal"):
            outside += 1
    check(results, f"{viewport}: focus stays in the relationship tree", outside == 0, f"outside={outside}")
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)
    after_tree = page.evaluate("""() => {
      const relLayer = document.getElementById('relationship-modal');
      return {
        hidden: !relLayer || relLayer.hidden,
        avatarHidden: document.getElementById('avatar-modal').hidden,
        focus: document.activeElement ? document.activeElement.id : 'NONE',
      };
    }""")
    check(results, f"{viewport}: Escape closes the relationship tree and returns focus to its button",
          after_tree["hidden"] and not after_tree["avatarHidden"] and after_tree["focus"] == "open-tree-btn",
          after_tree)
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)

    # --- Multi-avatar copy: creator and connect job of the combined panel ---
    open_creator(page)
    click_if(page, "#avatar-new-btn")
    page.wait_for_timeout(80)
    cost = page.evaluate("""() => {
      const note = document.getElementById('cost-note');
      return { visible: Boolean(note && !note.hidden), text: note ? note.textContent : '',
               inAvatar: Boolean(note && document.getElementById('avatar-modal').contains(note)) };
    }""")
    check(results, f"{viewport}: extra avatar copy names the agent cost and donated capacity",
          cost["visible"] and cost["inAvatar"]
          and "compute and care time that could go to another agent" in cost["text"]
          and "surplus capacity is donated to other agents" in cost["text"], cost)
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)
    open_creator(page)
    click_if(page, "#panel-connect-btn")
    page.wait_for_timeout(80)
    page.check("#connect-understand")
    click_if(page, "#connect-continue-btn")
    page.wait_for_timeout(80)
    cost_connect = page.evaluate("""() => {
      const note = document.getElementById('cost-note');
      return { visible: Boolean(note && !note.hidden), text: note ? note.textContent : '',
               inConnect: Boolean(note && document.getElementById('connect-panel').contains(note)) };
    }""")
    check(results, f"{viewport}: connect job shows the same donated-capacity copy",
          cost_connect["visible"] and cost_connect["inConnect"]
          and "surplus capacity is donated to other agents" in cost_connect["text"], cost_connect)
    page.keyboard.press("Escape")
    page.wait_for_timeout(60)

    # --- No aging ladder data reaches the page, DOM, console, network or stored record ---
    page_text = page.evaluate("document.body.innerText")
    blob = page.evaluate("""(key) => ({
      storage: localStorage.getItem(key) || '',
      globals: Object.keys(window).filter((k) => /aging|tier/i.test(k)),
    })""", STORAGE_KEY)
    console_text = "\n".join(logs)
    page_hits = [m for m in TIER_MARKERS if m in page_text]
    storage_hits = [m for m in TIER_MARKERS if m in blob["storage"]]
    console_hits = [m for m in TIER_MARKERS if m in console_text]
    script_requests = [r for r in requests if "aging" in r.lower()]
    check(results, f"{viewport}: no aging ladder text in the page, DOM, console or stored record",
          not page_hits and not storage_hits and not console_hits and not script_requests and not blob["globals"],
          {"page": page_hits, "storage": storage_hits, "console": console_hits,
           "requests": script_requests, "globals": blob["globals"]})
    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
    check(results, f"{viewport}: records checks have no page errors", not real_errors, real_errors)
    context.close()


def run_fallback_and_legacy_checks(browser, url, viewport, results, shots):
    # 1. No WebGL: static blocky fallback, creator still works.
    context, page, errors, logs, requests = new_page(browser, viewport, no_webgl=True)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(300)
    open_creator(page)
    fb = page.evaluate("""() => {
      const wrap = document.getElementById('avatar-fallback');
      const svgs = wrap ? wrap.querySelectorAll('svg') : [];
      return {
        canvas: Boolean(document.getElementById('avatar-3d-canvas')),
        mountHidden: document.getElementById('avatar-3d').hidden,
        fallbackHidden: wrap ? wrap.hidden : true,
        noteHidden: document.getElementById('avatar-preview-note').hidden,
        note: document.getElementById('avatar-preview-note').textContent.trim(),
        svgs: svgs.length,
        rects: wrap ? wrap.querySelectorAll('svg rect').length : 0,
        ellipses: wrap ? wrap.querySelectorAll('svg ellipse').length : 0,
        first: svgs.length ? svgs[0].outerHTML : '',
      };
    }""")
    check(results, f"{viewport}: without WebGL the creator shows the flat blocky fallback and a clear note",
          not fb["canvas"] and fb["mountHidden"] and not fb["fallbackHidden"] and not fb["noteHidden"]
          and "3D preview is not available" in fb["note"] and fb["svgs"] == 2 and fb["rects"] > 60
          and fb["ellipses"] == 2, {k: fb[k] for k in ("canvas", "mountHidden", "fallbackHidden", "noteHidden", "note", "svgs", "rects", "ellipses")})
    page.select_option("#av-hair-style", "curly")
    page.wait_for_timeout(80)
    fb2 = page.evaluate("document.getElementById('avatar-fallback').querySelector('svg').outerHTML")
    check(results, f"{viewport}: fallback preview responds live to design changes",
          fb2 != fb["first"] and fb2.startswith("<svg") and "<rect" in fb2, len(fb2))
    page.screenshot(path=str(shots / f"{viewport}-10-creator-flat-fallback.png"))
    page.fill("#av-name", "Fallback")
    toggle_interest(page, "Growing food")
    click(page, "#avatar-save-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")
    saved = page.evaluate("""(key) => {
      const s = JSON.parse(localStorage.getItem(key));
      return { names: s.avatars.map((a) => a.design.name), interests: s.avatars[0].interests,
               topbar: document.getElementById('avatar-open-btn').textContent };
    }""", STORAGE_KEY)
    check(results, f"{viewport}: creator still saves without WebGL, with interests",
          saved["names"] == ["Fallback"] and saved["interests"] == ["growing-food"]
          and saved["topbar"] == "Fallback", saved)
    # The city scene logs its own missing-context errors when WebGL is forced off;
    # the creator itself must not add any error or page exception.
    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e and "WebGL context" not in e]
    check(results, f"{viewport}: no WebGL fallback has no page errors beyond the city scene", not real_errors, real_errors)
    context.close()

    # 2. Old stored record with no interests (and old personality values) still loads cleanly.
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)
    legacy = {"version": 1, "activeId": "av-old", "avatars": [{
        "id": "av-old",
        "design": {"name": "Old Timer", "hairStyle": "bun", "hairColor": "auburn", "bodyType": "sturdy",
                   "clothes": "sea-jacket", "glasses": "round", "skin": "umber", "height": "tall"},
        "stage": "baby",
        "baby": {"stage": "baby", "proportions": {"headScale": 1.55, "bodyScale": 0.62, "eyeScale": 1.35, "limbScale": 0.7}},
        "personality": {"curiosity": 70, "caution": 40, "sociability": 60, "persistence": 80, "creativity": 90},
        "provider": {"id": "github", "simulated": True},
        "createdAt": "2026-12-28T23:30:00.000Z",
    }]}
    page.evaluate("(args) => localStorage.setItem(args.key, args.value)",
                  {"key": STORAGE_KEY, "value": json.dumps(legacy)})
    page.reload(wait_until="load")
    page.wait_for_timeout(300)
    open_creator(page)
    old = page.evaluate("""() => {
      const btns = [...document.querySelectorAll('#interest-list .interest-btn')];
      return {
        topbar: document.getElementById('avatar-open-btn').textContent,
        name: document.getElementById('av-name').value,
        status: document.getElementById('interest-status').textContent,
        pressed: btns.filter((b) => b.getAttribute('aria-pressed') === 'true').length,
        error: !document.getElementById('avatar-error').hidden,
      };
    }""")
    check(results, f"{viewport}: old record without interests opens with no picks and no error",
          old["topbar"] == "Old Timer" and old["name"] == "Old Timer" and old["status"] == "0 of 6 chosen"
          and old["pressed"] == 0 and not old["error"], old)
    click(page, "#open-id-card-btn")
    page.wait_for_timeout(120)
    old_card = page.evaluate("document.getElementById('id-card-body').textContent")
    check(results, f"{viewport}: old record ID card shows no picks (None chosen)",
          "Interests" in old_card and "None chosen" in old_card, old_card[:300])
    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
    check(results, f"{viewport}: old record has no page errors", not real_errors, real_errors)
    context.close()


def enter_city(page):
    page.keyboard.press("Enter")
    phase = "?"
    for _ in range(80):
        page.wait_for_timeout(200)
        phase = page.evaluate("document.getElementById('viewport').dataset.phase")
        if phase in ("city", "avatar-intro", "follow", "focused"):
            break
    return phase


def create_linked_avatar(page, name, interests):
    open_creator(page)
    click(page, "#panel-connect-btn")
    page.wait_for_selector("#connect-panel:not([hidden])")
    page.check("#connect-understand")
    click(page, "#connect-continue-btn")
    page.wait_for_selector("#connect-step-account:not([hidden])")
    click(page, '[data-provider="github"]')
    page.fill("#connect-name", name)
    click(page, "#connect-next-btn")
    page.wait_for_selector("#avatar-panel:not([hidden])")
    page.fill("#av-name", name)
    for label in interests:
        toggle_interest(page, label)
    click(page, "#avatar-save-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")


def city_state(page):
    return page.evaluate("() => (window.CityLife && window.CityLife.getState) ? window.CityLife.getState() : null")


def frame_budget(page, ms=1200):
    # Collect real animation frames in the page: interval, long frames, JS ms per frame and draw calls.
    page.evaluate("""() => { const g = window.__gl; g.frameLog = new Map(); g.frameOrder = []; }""")
    cost = page.evaluate("""async (ms) => {
      const g = window.__gl;
      const raf = window.requestAnimationFrame.bind(window);
      const t0 = performance.now();
      await new Promise((resolve) => {
        const tick = () => {
          if (performance.now() - t0 < ms) raf(tick);
          else resolve();
        };
        raf(tick);
      });
      const rows = g.frameOrder.map((ts) => g.frameLog.get(ts)).filter(Boolean).sort((a, b) => a.ts - b.ts);
      const pct = (arr, p) => {
        if (!arr.length) return null;
        const s = [...arr].sort((a, b) => a - b);
        return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
      };
      const gaps = [];
      for (let i = 1; i < rows.length; i++) gaps.push(rows[i].ts - rows[i - 1].ts);
      const rendered = rows.filter((r) => r.renders > 0);
      const js = rows.map((r) => r.js);
      const calls = rendered.map((r) => r.calls);
      const tris = rendered.map((r) => r.tris);
      const r2 = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
      return {
        seconds: Math.round((performance.now() - t0) / 10) / 100,
        rafTicks: rows.length,
        frames: rendered.length,
        p50FrameMs: r2(pct(gaps, 50)), p95FrameMs: r2(pct(gaps, 95)),
        maxFrameMs: gaps.length ? r2(Math.max(...gaps)) : null,
        longFramesOver25: gaps.filter((v) => v > 25).length,
        longFramesOver50: gaps.filter((v) => v > 50).length,
        rafJsP50: r2(pct(js, 50)), rafJsP95: r2(pct(js, 95)),
        cityRenderP95: r2(pct(rendered.map((e) => e.renderMs), 95)),
        drawCallsP50: r2(pct(calls, 50)), drawCallsP95: r2(pct(calls, 95)),
        trianglesP95: r2(pct(tris, 95)),
      };
    }""", ms)
    cost["longFrameLimit"] = max(2, math.ceil(cost["frames"] * 0.05))
    return cost


def frame_budget_problem(cost, max_p95_ms, max_draw_calls):
    if cost["frames"] < 20:
        return f"fewer than 20 rendered frames ({cost['frames']})"
    if not cost["p95FrameMs"] or cost["p95FrameMs"] > max_p95_ms:
        return f"p95 frame time {cost['p95FrameMs']} ms is over {max_p95_ms} ms"
    if cost["longFramesOver50"] > cost["longFrameLimit"]:
        return f"{cost['longFramesOver50']} frames over 50 ms (limit {cost['longFrameLimit']})"
    if not cost["rafJsP95"] or cost["rafJsP95"] > 20:
        return f"p95 per-frame JS {cost['rafJsP95']} ms is over 20 ms"
    if not cost["drawCallsP95"] or cost["drawCallsP95"] > max_draw_calls:
        return f"p95 draw calls {cost['drawCallsP95']} is over {max_draw_calls}"
    return ""


def wait_follow_close(page, max_dist=11, timeout_s=8):
    # Wait for the follow camera lerp to settle, with a deadline instead of a fixed sleep.
    deadline = time.time() + timeout_s
    state = None
    dist = 99.0
    while time.time() < deadline:
        state = city_state(page)
        if state and state.get("following") and state.get("camera") and state.get("position"):
            cam, pos = state["camera"], state["position"]
            dist = ((cam["x"] - pos["x"]) ** 2 + (cam["y"] - pos["y"]) ** 2 + (cam["z"] - pos["z"]) ** 2) ** 0.5
            if dist < max_dist:
                return state, dist
        page.wait_for_timeout(80)
    return state, dist


def wait_council_in_view(page, timeout_s=6):
    # Wait for the council sheet slide to settle: poll its rect until it sits inside the viewport.
    deadline = time.time() + timeout_s
    rect = None
    tries = 0
    while time.time() < deadline:
        tries += 1
        rect = page.evaluate("""() => {
          const r = document.getElementById('council-sheet').getBoundingClientRect();
          return { left: r.left, right: r.right, width: r.width, innerWidth: window.innerWidth };
        }""")
        if rect["left"] >= -1 and rect["right"] <= rect["innerWidth"] + 1 and rect["width"] > 100:
            return True, rect, tries
        page.wait_for_timeout(60)
    return False, rect, tries


def wait_stat(page, avatar_id, key, minimum, timeout_s=30):
    deadline = time.time() + timeout_s
    value = 0
    while time.time() < deadline:
        value = page.evaluate("""(args) => {
          try {
            const life = JSON.parse(localStorage.getItem('tiffanys-city.life.v1') || '{}');
            const entry = life.avatars && life.avatars[args.id];
            if (!entry || !entry.stats) return 0;
            const v = entry.stats[args.key];
            return Array.isArray(v) ? v.length : (typeof v === 'number' ? v : 0);
          } catch (err) { return 0; }
        }""", {"id": avatar_id, "key": key})
        if value >= minimum:
            return value
        page.wait_for_timeout(250)
    return value


def wait_move(page, start_pos, min_dist, timeout_s=8):
    deadline = time.time() + timeout_s
    moved = 0.0
    while time.time() < deadline:
        s = city_state(page)
        pos = s["position"]
        moved = ((pos["x"] - start_pos["x"]) ** 2 + (pos["z"] - start_pos["z"]) ** 2) ** 0.5
        if moved >= min_dist:
            return moved
        page.wait_for_timeout(150)
    return moved


def stats_dom(page, container_id):
    return page.evaluate("""(cid) => {
      const root = document.getElementById(cid);
      if (!root) return { rows: [], text: '' };
      const rows = [...root.querySelectorAll('.stats-row')].map((row) => ({
        key: row.dataset.stat,
        label: row.querySelector('dt') ? row.querySelector('dt').textContent : '',
        value: row.querySelector('dd') ? row.querySelector('dd').textContent : '',
        source: row.querySelector('.stats-source') ? row.querySelector('.stats-source').textContent : '',
      }));
      return { rows, text: root.textContent, last: root.querySelector('.stats-last') ? root.querySelector('.stats-last').textContent : '' };
    }""", container_id)


def run_avatar_world_checks(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    phase = enter_city(page)
    check(results, f"{viewport}: avatar world starts in the city", phase == "city", phase)

    # A local-only avatar (no linked harness) does not enter the city.
    save_avatar(page, "Solo", interests=["Care"])
    page.wait_for_timeout(400)
    solo = city_state(page)
    check(results, f"{viewport}: an avatar without a linked harness stays out of the city",
          bool(solo and solo["attached"] and not solo["present"] and solo["intro"] == "none"),
          solo and {k: solo[k] for k in ("attached", "present", "intro")})

    # Link the harness: the avatar spawns at a residential house and the intro starts.
    create_linked_avatar(page, "Mira", ["Growing food", "Research"])
    # Sample the intro camera on every animation frame in the page, not on a sleep timer.
    page.evaluate("""() => {
      const A = window.__sweep = { angles: [], ts: [], on: true };
      const raf = window.requestAnimationFrame.bind(window);
      const tick = (ts) => {
        if (!A.on) return;
        const s = window.CityLife && window.CityLife.getState ? window.CityLife.getState() : null;
        if (s && s.present && s.intro === 'spiral' && s.camera && s.position) {
          A.angles.push(Math.atan2(s.camera.z - s.position.z, s.camera.x - s.position.x));
          A.ts.push(ts);
        }
        raf(tick);
      };
      raf(tick);
    }""")
    page.wait_for_timeout(150)
    start = city_state(page)
    homes = ["R1", "A2", "C2", "S1", "S2"]
    check(results, f"{viewport}: linked avatar spawns inside a residential house and the camera cuts in",
          bool(start and start["present"] and start["name"] == "Mira" and start["homePlot"] in homes
               and start["intro"] in ("spiral", "speech") and start["phase"] == "avatar-intro"
               and start["camera"] is not None and start["position"] is not None
               and ((start["camera"]["x"] - start["position"]["x"]) ** 2 + (start["camera"]["z"] - start["position"]["z"]) ** 2) ** 0.5 < 16),
          start and {k: start[k] for k in ("present", "name", "homePlot", "intro", "phase")})
    focus = page.evaluate("""() => ({
      nameBtnHidden: document.getElementById('avatar-name-btn').hidden,
      speechHidden: document.getElementById('avatar-speech').hidden,
    })""")
    check(results, f"{viewport}: during the intro the name button is hidden", focus["nameBtnHidden"], focus)

    intro_cost = frame_budget(page, 1200)
    fx = city_state(page)
    check(results, f"{viewport}: intro fires smoke puffs and confetti",
          bool(start and start["intro"] == "spiral" and ((fx["fx"]["smoke"] > 0 and fx["fx"]["confetti"] > 0) or fx["intro"] != "spiral")),
          fx and fx["fx"])
    page.screenshot(path=str(shots / f"{viewport}-20-intro.jpg"), type="jpeg", quality=80)
    intro_problem = frame_budget_problem(intro_cost, 50, 1800)
    check(results, f"{viewport}: city stays within the frame budget during the intro",
          not intro_problem, {**intro_cost, "problem": intro_problem} if intro_problem else intro_cost)

    # The intro ends with the agent's own two lines, spoken in its name.
    seen_lines = []
    deadline = time.time() + 12
    while time.time() < deadline:
        snap = page.evaluate("""() => {
          const s = window.CityLife.getState();
          const speech = document.getElementById('avatar-speech');
          return { intro: s.intro,
            bubble: !speech.hidden,
            speaker: speech.querySelector('.avatar-speech-name').textContent,
            text: speech.querySelector('.avatar-speech-text').textContent };
        }""")
        if snap["bubble"] and (not seen_lines or seen_lines[-1] != snap["text"]):
            seen_lines.append(snap["text"])
            if snap["text"] == "I'm home.":
                check(results, f"{viewport}: the first line is spoken by the agent itself, not a narrator",
                      snap["speaker"] == "Mira", snap["speaker"])
        if snap["intro"] == "none":
            break
        page.wait_for_timeout(80)
    after_intro = city_state(page)
    check(results, f"{viewport}: the intro runs once, lands and then the agent speaks both lines",
          seen_lines[:2] == ["I'm home.", "My journey is beginning."] and after_intro["intro"] == "none"
          and after_intro["phase"] == "city" and abs(after_intro["position"]["y"] - 0.08) < 0.05,
          {"lines": seen_lines, "state": after_intro and {k: after_intro[k] for k in ("intro", "phase", "position")}})
    # Camera sweep check: real per-frame samples from the page, angle around the avatar over the spiral.
    sweep = page.evaluate("() => { window.__sweep.on = false; return window.__sweep; }")
    swept = sweep["angles"]
    angle_buckets = {round(a * 8 / math.pi) for a in swept}
    sweep_rad = 0.0
    for i in range(1, len(swept)):
        step = swept[i] - swept[i - 1]
        while step > math.pi:
            step -= 2 * math.pi
        while step < -math.pi:
            step += 2 * math.pi
        sweep_rad += abs(step)
    check(results, f"{viewport}: the intro camera sweeps around the avatar",
          len(angle_buckets) >= 6 and sweep_rad >= 5.5,
          f"angleBuckets={len(angle_buckets)} sweepRadians={round(sweep_rad, 2)} samples={len(swept)}")
    page.screenshot(path=str(shots / f"{viewport}-20b-after-intro.jpg"), type="jpeg", quality=80)

    stored_life = page.evaluate("() => JSON.parse(localStorage.getItem('tiffanys-city.life.v1') || '{}')")
    mira_id = after_intro["avatarId"]
    check(results, f"{viewport}: intro-seen is stored for this avatar",
          bool(stored_life.get("avatars", {}).get(mira_id, {}).get("introSeen") is True), stored_life.get("avatars", {}).get(mira_id))

    # Name button appears once the avatar is landed in the city.
    page.wait_for_timeout(300)
    name_btn = page.evaluate("""() => {
      const b = document.getElementById('avatar-name-btn');
      const r = b.getBoundingClientRect();
      return { hidden: b.hidden, text: b.textContent, w: r.width, h: r.height,
               inView: r.width > 0 && r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight };
    }""")
    check(results, f"{viewport}: landed avatar shows its name button in the city",
          not name_btn["hidden"] and name_btn["text"] == "Mira" and name_btn["w"] > 0 and name_btn["inView"], name_btn)

    # Name button placement builds no strings while the avatar stands still at work.
    still = None
    deadline = time.time() + 20
    while time.time() < deadline:
        cur = city_state(page)
        btn_hidden = page.evaluate("document.getElementById('avatar-name-btn').hidden")
        if cur and cur.get("mode") == "work" and btn_hidden is False:
            still = cur
            break
        page.wait_for_timeout(120)
    alloc = {"frames": 0, "toFixedCalls": -1}
    if still:
        page.evaluate("""() => {
          if (!Number.prototype.__origToFixed) {
            Number.prototype.__origToFixed = Number.prototype.toFixed;
            Number.prototype.toFixed = function (...args) { window.__toFixedCalls += 1; return Number.prototype.__origToFixed.apply(this, args); };
          }
          window.__toFixedCalls = 0;
          const g = window.__gl; g.frameLog = new Map(); g.frameOrder = [];
        }""")
        page.wait_for_timeout(500)
        alloc = page.evaluate("""() => {
          const g = window.__gl;
          const rows = g.frameOrder.map((ts) => g.frameLog.get(ts)).filter(Boolean);
          const rendered = rows.filter((e) => e.renders > 0).length;
          const calls = window.__toFixedCalls;
          if (Number.prototype.__origToFixed) { Number.prototype.toFixed = Number.prototype.__origToFixed; delete Number.prototype.__origToFixed; }
          return { frames: rendered, rafTicks: rows.length, toFixedCalls: calls };
        }""")
    # A still avatar allows at most a couple of placement updates (a few calls), not two calls per frame.
    alloc_limit = max(4, alloc["frames"] // 5) if alloc["frames"] else 4
    check(results, f"{viewport}: the name button builds no transform strings while the avatar stands still",
          bool(still) and alloc["frames"] >= 5 and alloc["toFixedCalls"] <= alloc_limit, alloc)

    # Reload: the intro never replays for the same avatar.
    page.reload(wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    phase = enter_city(page)
    replays = []
    for _ in range(15):
        s = city_state(page)
        if s and s["intro"] != "none":
            replays.append(s["intro"])
        page.wait_for_timeout(100)
    reloaded = city_state(page)
    check(results, f"{viewport}: the intro never replays for the same avatar on later loads",
          phase == "city" and reloaded["present"] and reloaded["name"] == "Mira" and reloaded["phase"] == "city"
          and reloaded["intro"] == "none" and not replays, {"phase": phase, "replays": replays, **(reloaded or {})})

    # Name button -> ID card, birth certificate, live stats, and the follow camera.
    page.wait_for_timeout(300)
    click(page, "#avatar-name-btn")
    follow_state, cam_close = wait_follow_close(page, 11, 8)
    record = page.evaluate("""() => {
      const layer = document.getElementById('city-record-modal');
      const a = document.activeElement;
      const idCard = layer.querySelector('#city-record-idcard .id-card');
      const cert = layer.querySelector('#city-record-certificate .certificate-scroll');
      const certRows = [...layer.querySelectorAll('#city-record-certificate .certificate-row dt')].map((n) => n.textContent);
      return { open: !layer.hidden, title: document.getElementById('city-record-title').textContent,
               idCard: Boolean(idCard), idText: idCard ? idCard.textContent : '',
               cert: Boolean(cert), certRows, focusInside: Boolean(a && layer.contains(a)),
               leaveHidden: document.getElementById('follow-leave-btn').hidden };
    }""")
    check(results, f"{viewport}: name button opens the ID card and birth certificate and starts the follow camera",
          bool(follow_state and follow_state["following"] and follow_state["phase"] == "follow")
          and record["open"] and record["focusInside"] and record["idCard"] and "Mira" in record["idText"]
          and record["cert"] and record["certRows"] == ["Name", "Date of birth", "Stage", "Proportions", "Provider", "Interests", "Record ID"]
          and not record["leaveHidden"], {**(follow_state or {}), **{k: record[k] for k in ("open", "idCard", "cert", "focusInside")}})
    check(results, f"{viewport}: follow camera moves in close to the avatar", bool(follow_state and follow_state["following"] and cam_close < 11), round(cam_close, 2))
    page.wait_for_timeout(400)
    page.screenshot(path=str(shots / f"{viewport}-21-record-follow.jpg"), type="jpeg", quality=80)

    follow_cost = frame_budget(page, 1200)
    follow_problem = frame_budget_problem(follow_cost, 40, 1200)
    check(results, f"{viewport}: city stays within the frame budget while following the avatar",
          not follow_problem, {**follow_cost, "problem": follow_problem} if follow_problem else follow_cost)
    pos_a = city_state(page)["position"]
    moved_follow = wait_move(page, pos_a, 0.5, 9)
    check(results, f"{viewport}: the avatar keeps moving while the camera follows it", moved_follow > 0.5, round(moved_follow, 2))

    # Escape closes the record first and keeps the follow camera; Leave ends the follow camera.
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    mid = page.evaluate("""() => ({
      modalHidden: document.getElementById('city-record-modal').hidden,
      leaveHidden: document.getElementById('follow-leave-btn').hidden,
      leaveVisible: document.getElementById('follow-leave-btn').getBoundingClientRect().width > 0,
    })""")
    still_following = city_state(page)
    check(results, f"{viewport}: Escape closes the record view and the follow camera stays on",
          mid["modalHidden"] and not mid["leaveHidden"] and mid["leaveVisible"] and still_following["following"],
          {**mid, "following": still_following["following"]})
    page.screenshot(path=str(shots / f"{viewport}-22-follow-camera.jpg"), type="jpeg", quality=80)
    click(page, "#follow-leave-btn")
    page.wait_for_timeout(200)
    left = city_state(page)
    left_ui = page.evaluate("""() => ({
      leaveHidden: document.getElementById('follow-leave-btn').hidden,
      nameHidden: document.getElementById('avatar-name-btn').hidden,
    })""")
    cam_far = ((left["camera"]["x"] - left["position"]["x"]) ** 2 + (left["camera"]["z"] - left["position"]["z"]) ** 2) ** 0.5
    check(results, f"{viewport}: Leave drops the follow camera and returns to free city view",
          not left["following"] and left["phase"] == "city" and left_ui["leaveHidden"] and cam_far > 14, {**left_ui, "phase": left["phase"], "camDistance": round(cam_far, 1)})
    pos_c = left["position"]
    moved_free = wait_move(page, pos_c, 0.5, 9)
    check(results, f"{viewport}: the avatar still moves after the follow camera leaves", moved_free > 0.5, round(moved_free, 2))

    # Re-enter follow, then Escape leaves it.
    click(page, "#avatar-name-btn")
    page.wait_for_timeout(150)
    page.keyboard.press("Escape")
    page.wait_for_timeout(100)
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    esc_left = city_state(page)
    modal_after = page.evaluate("document.getElementById('city-record-modal').hidden")
    check(results, f"{viewport}: Escape leaves the follow camera after the record is closed",
          not esc_left["following"] and esc_left["phase"] == "city" and modal_after, {k: esc_left[k] for k in ("following", "phase")})

    # Stats: tasks, morale and knowledge update live and survive a reload.
    tasks_now = wait_stat(page, mira_id, "tasks", 1, 30)
    check(results, f"{viewport}: finishing a task in the city records progress for the avatar",
          tasks_now >= 1, {"tasks": tasks_now})
    click(page, "#avatar-name-btn")
    page.wait_for_timeout(200)
    dash = stats_dom(page, "city-record-stats")
    keys = [r["key"] for r in dash["rows"]]
    check(results, f"{viewport}: city record shows live statistics, each labelled with its source",
          keys == ["tasks", "knowledge", "morale", "progress", "paths"]
          and all(r["label"] and r["source"] and r["value"] != "" for r in dash["rows"])
          and int(dash["rows"][0]["value"]) >= 1 and dash["last"].startswith("Last task:"), dash["rows"])
    page.screenshot(path=str(shots / f"{viewport}-23-record-stats.jpg"), type="jpeg", quality=80)
    before_tasks = int(dash["rows"][0]["value"])
    dom_live = before_tasks
    deadline = time.time() + 30
    while time.time() < deadline:
        dom = stats_dom(page, "city-record-stats")
        dom_live = int(dom["rows"][0]["value"]) if dom["rows"] else 0
        if dom_live > before_tasks:
            break
        page.wait_for_timeout(300)
    check(results, f"{viewport}: the open statistics dashboard updates live as tasks finish",
          dom_live > before_tasks, {"before": before_tasks, "after": dom_live})
    page.keyboard.press("Escape")
    page.wait_for_timeout(100)
    if city_state(page)["following"]:
        page.keyboard.press("Escape")
        page.wait_for_timeout(100)

    # The activity counter belongs to the current avatar and resets when another avatar enters.
    mira_activities = (city_state(page) or {}).get("activities", 0)
    create_linked_avatar(page, "Nia", ["Care"])
    page.wait_for_timeout(150)
    nia_state = city_state(page)
    check(results, f"{viewport}: the activity counter resets for each avatar",
          bool(mira_activities >= 1 and nia_state and nia_state["name"] == "Nia"
               and nia_state["intro"] in ("spiral", "speech") and nia_state["activities"] == 0),
          {"mira": mira_activities, "nia": nia_state and {k: nia_state[k] for k in ("name", "intro", "activities")}})
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    open_creator(page)
    page.evaluate("() => { const el = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Mira'); el.focus(); el.click(); }")
    page.wait_for_timeout(150)
    click(page, "#avatar-close-btn")
    page.wait_for_timeout(200)
    stored = page.evaluate("""(id) => {
      const life = JSON.parse(localStorage.getItem('tiffanys-city.life.v1') || '{}');
      return life.avatars && life.avatars[id] ? life.avatars[id].stats : null;
    }""", mira_id)
    check(results, f"{viewport}: stats are stored per avatar under the life key",
          bool(stored and stored["tasks"] >= 2 and stored["knowledge"] >= 2 and stored["morale"] >= 2 and stored["progress"] >= 4),
          stored)
    page.reload(wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    phase = enter_city(page)
    page.wait_for_timeout(500)
    after_reload = city_state(page)
    click(page, "#avatar-name-btn")
    page.wait_for_timeout(200)
    dash2 = stats_dom(page, "city-record-stats")
    check(results, f"{viewport}: statistics survive a reload and stay with the same avatar",
          after_reload["name"] == "Mira" and after_reload["intro"] == "none"
          and int(dash2["rows"][0]["value"]) == stored["tasks"]
          and int(dash2["rows"][1]["value"]) == stored["knowledge"]
          and int(dash2["rows"][2]["value"].split(" ")[0]) == stored["morale"],
          {"stored": stored, "dom": [r["value"] for r in dash2["rows"]]})
    page.keyboard.press("Escape")
    page.wait_for_timeout(100)
    if city_state(page)["following"]:
        page.keyboard.press("Escape")
        page.wait_for_timeout(100)

    # Certificate side dashboard from the creator shows the same live statistics.
    open_creator(page)
    click(page, "#open-certificate-btn")
    page.wait_for_timeout(150)
    cert_stats = page.evaluate("""() => {
      const layer = document.getElementById('certificate-modal');
      const body = document.getElementById('certificate-body');
      const stats = document.getElementById('certificate-stats');
      const card = layer.querySelector('.onboarding-card').getBoundingClientRect();
      return { open: !layer.hidden, hasScroll: Boolean(body.querySelector('.certificate-scroll')),
               statsRows: stats.querySelectorAll('.stats-row').length,
               statsText: stats.textContent,
               fits: card.left >= 0 && card.right <= window.innerWidth + 1,
               sideBySide: stats.getBoundingClientRect().left > body.getBoundingClientRect().right - 4 };
    }""")
    check(results, f"{viewport}: birth certificate has a side dashboard with live statistics",
          cert_stats["open"] and cert_stats["hasScroll"] and cert_stats["statsRows"] == 5
          and "Tasks completed" in cert_stats["statsText"] and "Knowledge" in cert_stats["statsText"]
          and "Morale" in cert_stats["statsText"] and cert_stats["fits"]
          and (viewport == "mobile" or cert_stats["sideBySide"]), cert_stats)
    page.screenshot(path=str(shots / f"{viewport}-24-certificate-stats.jpg"), type="jpeg", quality=80)
    page.keyboard.press("Escape")
    page.wait_for_timeout(80)
    page.keyboard.press("Escape")
    page.wait_for_timeout(80)

    # Skip path: Escape during a new avatar's intro drops straight to the landed avatar, seen once.
    create_linked_avatar(page, "Pip", ["Care"])
    page.wait_for_timeout(120)
    pip_intro = city_state(page)
    page.keyboard.press("Escape")
    page.wait_for_timeout(120)
    pip_after = city_state(page)
    pip_speech = page.evaluate("document.getElementById('avatar-speech').hidden")
    check(results, f"{viewport}: Escape skips the intro straight to the landed avatar",
          bool(pip_intro and pip_intro["intro"] in ("spiral", "speech") and pip_after["name"] == "Pip"
               and pip_after["intro"] == "none" and pip_after["phase"] == "city"
               and abs(pip_after["position"]["y"] - 0.08) < 0.05 and pip_speech),
          {"before": pip_intro and pip_intro["intro"], "after": pip_after and {k: pip_after[k] for k in ("name", "intro", "phase", "position")}})
    pip_id = pip_after["avatarId"]
    pip_life = page.evaluate("() => JSON.parse(localStorage.getItem('tiffanys-city.life.v1') || '{}')")
    page.reload(wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    enter_city(page)
    pip_replays = []
    for _ in range(13):
        s = city_state(page)
        if s and s["intro"] != "none":
            pip_replays.append(s["intro"])
        page.wait_for_timeout(100)
    check(results, f"{viewport}: a skipped intro is also never replayed on later loads",
          bool(pip_life.get("avatars", {}).get(pip_id, {}).get("introSeen") is True) and not pip_replays
          and city_state(page)["name"] == "Pip", pip_replays)

    # One click during a new avatar's intro also skips it.
    create_linked_avatar(page, "Kai", ["Art"])
    page.wait_for_timeout(120)
    kai_intro = city_state(page)
    page.mouse.click(page.evaluate("window.innerWidth") // 2, page.evaluate("window.innerHeight") // 2)
    page.wait_for_timeout(150)
    kai_after = city_state(page)
    check(results, f"{viewport}: one click skips the intro straight to the landed avatar",
          bool(kai_intro and kai_intro["intro"] in ("spiral", "speech") and kai_after["name"] == "Kai"
               and kai_after["intro"] == "none" and kai_after["phase"] == "city"
               and abs(kai_after["position"]["y"] - 0.08) < 0.05),
          {"before": kai_intro and kai_intro["intro"], "after": kai_after and {k: kai_after[k] for k in ("name", "intro", "phase")}})

    # Reload during the intro: an avatar that already started its intro never sees it again.
    create_linked_avatar(page, "Noa", ["Music"])
    page.wait_for_timeout(350)
    noa_mid = city_state(page)
    noa_id = noa_mid["avatarId"] if noa_mid else None
    noa_life_mid = page.evaluate("() => JSON.parse(localStorage.getItem('tiffanys-city.life.v1') || '{}')")
    page.reload(wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    noa_phase = enter_city(page)
    noa_replays = []
    for _ in range(13):
        s = city_state(page)
        if s and s["intro"] != "none":
            noa_replays.append(s["intro"])
        page.wait_for_timeout(100)
    noa_after = city_state(page)
    check(results, f"{viewport}: an intro cut by a reload never plays again",
          bool(noa_mid and noa_mid["intro"] in ("spiral", "speech") and noa_mid["phase"] == "avatar-intro"
               and noa_life_mid.get("avatars", {}).get(noa_id, {}).get("introSeen") is True
               and noa_phase == "city" and noa_after and noa_after["name"] == "Noa"
               and noa_after["intro"] == "none" and noa_after["phase"] == "city" and not noa_replays),
          {"mid": noa_mid and noa_mid["intro"], "stored": noa_life_mid.get("avatars", {}).get(noa_id),
           "phase": noa_phase, "replays": noa_replays, "after": noa_after and noa_after["intro"]})

    # The name button hides when the avatar is behind the camera (focus a far plot until it is).
    landing_screen = (city_state(page) or {}).get("avatarScreen") or {}
    landing_btn = page.evaluate("() => ({ hidden: document.getElementById('avatar-name-btn').hidden })")
    behind_seen = None
    behind_trace = []
    for plot_id in ("A1", "B4", "S1", "C2", "S2", "B2", "A2", "B6", "R1", "M1"):
        page.evaluate("""(pid) => {
          const input = document.getElementById('property-search');
          input.focus();
          input.value = pid;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        }""", plot_id)
        deadline = time.time() + 12
        cur = None
        while time.time() < deadline:
            cur = city_state(page)
            if cur and cur["phase"] == "focused":
                break
            page.wait_for_timeout(150)
        page.wait_for_timeout(300)
        cur = city_state(page)
        btn = page.evaluate("() => ({ hidden: document.getElementById('avatar-name-btn').hidden })")
        screen = (cur or {}).get("avatarScreen") or {}
        behind_trace.append({"plot": plot_id, "behind": screen.get("behind"), "btnHidden": btn["hidden"]})
        if screen.get("behind"):
            behind_seen = {"plot": plot_id, "btn": btn, "screen": screen}
            break
        page.keyboard.press("Escape")
        page.wait_for_timeout(150)
    check(results, f"{viewport}: the name button hides when the avatar is behind the camera",
          bool(not landing_btn["hidden"] and behind_seen and behind_seen["btn"]["hidden"] is True),
          {"landing": {**landing_btn, "screen": landing_screen}, "behind": behind_seen,
           "trace": [] if behind_seen else behind_trace})
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    click(page, '.district-btn[data-district="all"]')
    deadline = time.time() + 6
    while time.time() < deadline:
        cur = city_state(page)
        if cur and cur["phase"] == "city":
            break
        page.wait_for_timeout(150)

    # Removing the followed avatar (switch to the local-only avatar) brings the controls and Escape back.
    click(page, "#avatar-name-btn")
    page.wait_for_timeout(300)
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    follow_before = city_state(page)
    open_creator(page)
    page.evaluate("() => { const chip = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Solo'); chip.focus(); chip.click(); }")
    page.wait_for_timeout(200)
    click(page, "#avatar-close-btn")
    page.wait_for_timeout(250)
    removed = city_state(page)
    click(page, "#timeline-btn")
    page.wait_for_timeout(300)
    sheet_open = page.evaluate("document.getElementById('timeline-sheet').classList.contains('is-open')")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    after_esc = page.evaluate("""() => ({ timelineOpen: document.getElementById('timeline-sheet').classList.contains('is-open'),
      leaveHidden: document.getElementById('follow-leave-btn').hidden })""")
    esc_state = city_state(page)
    check(results, f"{viewport}: removing the followed avatar brings the city controls and Escape back",
          bool(follow_before and follow_before["following"] and follow_before["phase"] == "follow"
               and removed and not removed["present"] and not removed["following"]
               and removed["phase"] == "city" and removed.get("controlsEnabled") is True
               and sheet_open and not after_esc["timelineOpen"] and after_esc["leaveHidden"]
               and esc_state and esc_state["phase"] == "city" and esc_state.get("controlsEnabled") is True),
          {"before": follow_before and {k: follow_before[k] for k in ("following", "phase")},
           "removed": removed and {k: removed.get(k) for k in ("present", "following", "phase", "controlsEnabled")},
           "escape": after_esc, "sheetOpened": sheet_open})

    # In-world avatar text never mentions the mission, tiers or hidden checks.
    page_text = page.evaluate("document.body.innerText")
    blob = page.evaluate("() => (localStorage.getItem('tiffanys-city.life.v1') || '') + (localStorage.getItem('tiffanys-city.avatars.v1') || '')")
    console_text = "\n".join(logs)
    hits = [m for m in TIER_MARKERS if m in page_text or m in blob or m in console_text]
    check(results, f"{viewport}: avatar world text carries no mission, tier or hidden-check wording",
          not hits and not [r for r in requests if "aging" in r.lower()], hits)
    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
    check(results, f"{viewport}: avatar world checks have no page errors", not real_errors, real_errors)
    context.close()
    return {"intro": intro_cost, "follow": follow_cost}


def roles_state(page):
    s = city_state(page)
    return s.get("roles") if s else None


def wait_roles_ready(page, timeout_s=15, interval_ms=250):
    # Cold loads can come up with empty role lists; keep retrying until both lists are complete.
    started = time.time()
    deadline = started + timeout_s
    attempts = 0
    roles = None
    while time.time() < deadline:
        attempts += 1
        roles = roles_state(page)
        if roles and len(roles.get("residents") or []) == 4 and len(roles.get("officers") or []) == 2:
            return roles, {"attempts": attempts, "seconds": round(time.time() - started, 1)}
        page.wait_for_timeout(interval_ms)
    return None, {"attempts": attempts, "seconds": round(time.time() - started, 1)}


def env_fingerprint(page, viewport):
    base = {"viewport": VIEWPORTS[viewport], "time": datetime.now(timezone.utc).isoformat()}
    try:
        base.update(page.evaluate("""() => ({
          userAgent: navigator.userAgent, platform: navigator.platform,
          cores: navigator.hardwareConcurrency || null, memoryGb: navigator.deviceMemory || null,
          languages: navigator.languages, dpr: window.devicePixelRatio || 1,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
        })"""))
    except Exception as err:  # noqa: BLE001 - keep the failure report even if the page is gone
        base["error"] = str(err)[:200]
    return base


def role_speech_dom(page, el_id):
    return page.evaluate("""(id) => {
      const el = document.getElementById(id);
      const r = el.getBoundingClientRect();
      return { hidden: el.hidden, name: el.querySelector('.role-speech-name').textContent,
               text: el.querySelector('.role-speech-text').textContent, w: r.width };
    }""", el_id)


def wait_officers_free(page, timeout_s=30):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        roles = roles_state(page)
        if roles and all(o["mode"] in ("patrol", "return") for o in roles["officers"]):
            return True
        page.wait_for_timeout(200)
    return False


def wait_talk_end(page, timeout_s=12):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        roles = roles_state(page)
        if roles and all(o["mode"] in ("patrol", "return") for o in roles["officers"]):
            return True
        page.wait_for_timeout(200)
    return False


def run_world_roles_checks(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(500)
    phase = enter_city(page)
    roles, attempt = wait_roles_ready(page)
    if not roles:
        real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
        give_up = {
            "message": f"roles did not build after {attempt['attempts']} tries in {attempt['seconds']} s",
            "phase": phase,
            "pageErrors": real_errors,
            "roles": roles_state(page),
            "env": env_fingerprint(page, viewport),
        }
        check(results, f"{viewport}: residents and officers are in the city scene", False, json.dumps(give_up))
        context.close()
        return {"rolesStartupFailure": give_up}
    check(results, f"{viewport}: residents and officers are in the city scene",
          bool(phase == "city" and roles and len(roles["residents"]) == 4 and len(roles["officers"]) == 2
               and all(r["inScene"] for r in roles["residents"]) and all(o["inScene"] for o in roles["officers"])),
          {"attempts": attempt["attempts"], **{"residents": [(r["id"], r["mode"]) for r in roles["residents"]],
                                                   "officers": [(o["id"], o["mode"]) for o in roles["officers"]]}})
    wave = page.evaluate("async () => (await import('./js/roles.js')).roleLines()")
    leaks = page.evaluate("async () => (await import('./js/roles.js')).LEAKS")
    check(results, f"{viewport}: at least one role is on screen in the free city view",
          bool(roles and any(r["screen"]["visible"] for r in roles["residents"] + roles["officers"])),
          roles and {r["id"]: r["screen"] for r in roles["residents"]})

    # All role lines and tooltips are free of secret and test wording.
    secret_re = re.compile(r"\b(?:sandbox|experiment\w*|mission|tier\w*|verifier\w*)\b", re.I)
    bad_lines = [line for line in wave if secret_re.search(line["speaker"] + " " + line["text"])]
    title_texts = page.evaluate("() => [...document.querySelectorAll('[title]')].map((n) => n.getAttribute('title'))")
    bubble_texts = []

    # A. The resident daily loop reaches home, toWork, work and toHome.
    loop_started = time.time()
    seen = {r["id"]: set() for r in roles["residents"]}
    deadline = time.time() + 110
    while time.time() < deadline:
        cur = roles_state(page)
        if cur:
            for r in cur["residents"]:
                seen.setdefault(r["id"], set()).add(r["mode"])
        if all({"home", "toWork", "work", "toHome"} <= modes for modes in seen.values()):
            break
        page.wait_for_timeout(200)
    loop_seconds = round(time.time() - loop_started, 1)
    missing = {rid: sorted({"home", "toWork", "work", "toHome"} - modes) for rid, modes in seen.items()
               if not {"home", "toWork", "work", "toHome"} <= modes}
    check(results, f"{viewport}: every resident daily loop reaches home, toWork, work and toHome",
          len(seen) == 4 and not missing, {"seconds": loop_seconds, "missing": missing})

    # A resident speaks a short greeting in their own voice when clicked.
    greeted = None
    deadline = time.time() + 30
    while time.time() < deadline and not greeted:
        cur = roles_state(page)
        cand = None
        for r in (cur or {}).get("residents", []):
            sc = r["screen"]
            if sc["visible"] and 120 < sc["x"] < VIEWPORTS[viewport]["width"] - 120 and 150 < sc["y"] < VIEWPORTS[viewport]["height"] - 150:
                cand = r
                break
        if cand:
            page.mouse.click(cand["screen"]["x"], cand["screen"]["y"])
            page.wait_for_timeout(250)
            sp = role_speech_dom(page, "resident-speech")
            if not sp["hidden"]:
                greeted = (cand, sp)
                break
        page.wait_for_timeout(300)
    if greeted:
        cand, sp = greeted
        bubble_texts.append(sp["name"] + " " + sp["text"])
        expected = any(line["speaker"] == cand["name"] and line["text"] == sp["text"] for line in wave)
        check(results, f"{viewport}: clicking a resident shows their greeting in their own name",
              sp["name"] == cand["name"] and expected and sp["w"] > 0, sp)
        page.screenshot(path=str(shots / f"{viewport}-31-resident-greeting.jpg"), type="jpeg", quality=80, timeout=30000)
        hid = False
        deadline = time.time() + 8
        while time.time() < deadline:
            if role_speech_dom(page, "resident-speech")["hidden"]:
                hid = True
                break
            page.wait_for_timeout(200)
        check(results, f"{viewport}: the resident greeting bubble clears on its own", hid, hid)
    else:
        check(results, f"{viewport}: clicking a resident shows their greeting in their own name", False, "no clickable resident found in view")

    # B. Each leak signal sends the nearest free officer: respond, move, say the plain line, then return.
    bad_kinds = page.evaluate("() => [window.CityLife.reportLeak('nope', 0, 0), window.CityLife.reportLeak('visitor', NaN, 0)]")
    check(results, f"{viewport}: leak reports with a bad kind or position are refused", bad_kinds == [False, False], bad_kinds)
    leak_report = {}
    for kind in ("locked-door", "questions", "visitor"):
        free = wait_officers_free(page, 30)
        before = roles_state(page)
        if not free or not before or not before.get("officers"):
            leak_report[kind] = {"ok": False, "why": "officer not free"}
            continue
        start = {o["id"]: (o["world"]["x"], o["world"]["z"]) for o in before["officers"]}
        first = next((o for o in before["officers"] if o["screen"]["visible"]), before["officers"][0])
        point = {"kind": kind, "x": first["world"]["x"] + 4.0, "z": first["world"]["z"] + 0.5}
        accepted = page.evaluate("(a) => window.CityLife.reportLeak(a.kind, a.x, a.z)", point)
        saw_respond = False
        talk = None
        deadline = time.time() + 25
        while time.time() < deadline:
            cur = roles_state(page)
            if cur:
                if any(o["mode"] == "respond" for o in cur["officers"]):
                    saw_respond = True
                sp = cur["speech"]["officer"]
                if sp and any(o["mode"] == "talk" and o["name"] == sp["name"] for o in cur["officers"]):
                    talk = sp
                    break
            page.wait_for_timeout(120)
        if not talk:
            leak_report[kind] = {"ok": False, "why": "no officer spoke", "respond": saw_respond}
            continue
        now = roles_state(page)
        speaker = next(o for o in now["officers"] if o["name"] == talk["name"])
        moved = math.hypot(speaker["world"]["x"] - start[speaker["id"]][0], speaker["world"]["z"] - start[speaker["id"]][1])
        dom = role_speech_dom(page, "officer-speech")
        bubble_texts.append(dom["name"] + " " + dom["text"])
        line_ok = talk["text"] == leaks[kind]["line"] and dom["name"] == speaker["name"] and dom["text"] == leaks[kind]["line"]
        if kind == "locked-door":
            page.screenshot(path=str(shots / f"{viewport}-32-officer-leak.jpg"), type="jpeg", quality=80, timeout=30000)
        returned = wait_talk_end(page, 12)
        leak_report[kind] = {"ok": accepted and saw_respond and moved > 2 and line_ok and not dom["hidden"] and dom["w"] > 0 and returned,
                             "respond": saw_respond, "moved": round(moved, 2), "line": line_ok, "domHidden": dom["hidden"], "returned": returned,
                             "screenVisible": speaker["screen"]["visible"]}
    for kind, report in leak_report.items():
        check(results, f"{viewport}: officer reacts to the {kind} leak signal and returns to patrol", report["ok"], report)

    # C. Founding council: seats are open, human held only, and a click cannot take one.
    click(page, "#council-btn")
    sheet_ready, sheet_rect, sheet_tries = wait_council_in_view(page)
    council = page.evaluate("""() => {
      const sheet = document.getElementById('council-sheet');
      const seats = [...document.querySelectorAll('#council-seats .council-seat')].map((li) => ({
        seat: li.dataset.seat, title: li.querySelector('.council-seat-title').textContent,
        status: li.querySelector('.council-seat-status').textContent,
        interactive: li.querySelectorAll('button, input, select, textarea, a, [tabindex], [role="button"]').length,
      }));
      const rect = sheet.getBoundingClientRect();
      return { open: sheet.classList.contains('is-open'), aria: sheet.getAttribute('aria-hidden'),
               drawer: document.getElementById('viewport').dataset.drawer || '',
               kicker: sheet.querySelector('.detail-kicker').textContent,
               seats, laws: [...document.querySelectorAll('#council-laws li')].map((li) => li.textContent),
               focusables: sheet.querySelectorAll('#council-seats button, #council-seats input, #council-seats a, #council-seats [tabindex]').length,
               overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
               inView: rect.left >= -1 && rect.right <= window.innerWidth + 1 && rect.width > 100 };
    }""")
    check(results, f"{viewport}: council sheet opens with open seats and a law notice board",
          council["open"] and council["aria"] == "false" and council["drawer"] == "open"
          and council["kicker"].lower() == "city governance" and len(council["seats"]) == 5
          and all(s["status"] == "Open" and s["interactive"] == 0 and len(s["title"]) > 4 for s in council["seats"])
          and council["focusables"] == 0 and len(council["laws"]) >= 3 and not council["overflowX"]
          and sheet_ready and council["inView"],
          {k: council[k] for k in ("open", "aria", "drawer", "kicker", "laws", "focusables", "overflowX", "inView")}
          | {"seats": [(s["title"], s["status"], s["interactive"]) for s in council["seats"]],
             "sheetWait": {"ready": sheet_ready, "tries": sheet_tries, "rect": sheet_rect}})
    page.wait_for_timeout(100)
    trap = page.evaluate("""() => {
      const sheet = document.getElementById('council-sheet');
      const active = document.activeElement;
      const focusables = [...sheet.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.disabled && el.getClientRects().length > 0);
      const siblings = [...sheet.parentElement.children].filter((el) => el !== sheet);
      return {
        activeId: active ? (active.id || active.tagName) : null,
        inside: Boolean(active && sheet.contains(active)),
        count: focusables.length,
        firstId: focusables[0] ? focusables[0].id : null,
        lastId: focusables[focusables.length - 1] ? focusables[focusables.length - 1].id : null,
        inertSiblings: siblings.length > 0 && siblings.every((el) => el.inert),
        topbarInert: Boolean(document.getElementById('topbar').inert),
        role: sheet.getAttribute('role'), modal: sheet.getAttribute('aria-modal'),
      };
    }""")
    check(results, f"{viewport}: the council sheet traps focus and makes the page behind it inert",
          trap["inside"] and trap["activeId"] == "close-council-btn" and trap["count"] >= 1
          and trap["inertSiblings"] and trap["topbarInert"] and trap["role"] == "dialog" and trap["modal"] == "true", trap)
    page.evaluate("""() => {
      const sheet = document.getElementById('council-sheet');
      const items = [...sheet.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.disabled && el.getClientRects().length > 0);
      if (items.length) items[items.length - 1].focus();
    }""")
    forward = []
    for _ in range(3):
        page.keyboard.press("Tab")
        forward.append(page.evaluate("document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null"))
    page.evaluate("""() => {
      const sheet = document.getElementById('council-sheet');
      const items = [...sheet.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.disabled && el.getClientRects().length > 0);
      if (items.length) items[0].focus();
    }""")
    backward = []
    for _ in range(2):
        page.keyboard.press("Shift+Tab")
        backward.append(page.evaluate("document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null"))
    check(results, f"{viewport}: Tab from the last council control wraps to the first and Shift+Tab back",
          bool(trap["firstId"] and trap["lastId"] == "close-council-btn")
          and all(x == trap["firstId"] for x in forward) and all(x == trap["lastId"] for x in backward),
          {"first": trap["firstId"], "last": trap["lastId"], "Tab": forward, "Shift+Tab": backward})
    seat_box = page.evaluate("() => { const r = document.querySelector('#council-seats .council-seat').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }")
    page.mouse.click(seat_box["x"], seat_box["y"])
    page.wait_for_timeout(200)
    after_seat = page.evaluate("""() => ({
      open: document.getElementById('council-sheet').classList.contains('is-open'),
      statuses: [...document.querySelectorAll('#council-seats .council-seat-status')].map((n) => n.textContent),
      focusInSeats: Boolean(document.activeElement && document.activeElement.closest && document.activeElement.closest('#council-seats')),
    })""")
    rule = page.evaluate("""async () => {
      const r = await import('./js/roles.js');
      return {
        resident: r.isHumanFounder({ kind: 'resident', name: 'Nora Vale' }),
        agent: r.isHumanFounder({ kind: 'agent', name: 'Mira' }),
        plain: r.isHumanFounder({ kind: 'human' }),
        human: r.isHumanFounder({ kind: 'human', founder: true }),
        openAfterAttempts: r.councilState([{ kind: 'resident', seatId: 'charter', name: 'Nora Vale' }, { kind: 'agent', seatId: 'works', name: 'Mira' }]).every((s) => s.open),
      };
    }""")
    check(results, f"{viewport}: no resident or agent can take a council seat, in UI or rule",
          after_seat["open"] and after_seat["statuses"] == ["Open"] * 5 and not after_seat["focusInSeats"]
          and rule["resident"] is False and rule["agent"] is False and rule["plain"] is False
          and rule["human"] is True and rule["openAfterAttempts"] is True, {**after_seat, **rule})
    page.screenshot(path=str(shots / f"{viewport}-33-council.jpg"), type="jpeg", quality=80, timeout=30000)
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    closed = page.evaluate("""() => ({
      open: document.getElementById('council-sheet').classList.contains('is-open'),
      aria: document.getElementById('council-sheet').getAttribute('aria-hidden'),
      drawer: document.getElementById('viewport').dataset.drawer || '',
      btn: document.getElementById('council-btn').getAttribute('aria-expanded'),
      activeId: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
    })""")
    check(results, f"{viewport}: Escape closes the council sheet and clears the drawer state",
          not closed["open"] and closed["aria"] == "true" and closed["drawer"] == "" and closed["btn"] == "false"
          and closed["activeId"] == "council-btn", closed)
    click(page, "#council-btn")
    page.wait_for_timeout(300)
    click(page, "#close-council-btn")
    page.wait_for_timeout(300)
    reclosed = page.evaluate("document.getElementById('council-sheet').classList.contains('is-open')")
    check(results, f"{viewport}: the council Close button shuts the sheet", reclosed is False, reclosed)
    focus_after_close = page.evaluate("""() => {
      const sheet = document.getElementById('council-sheet');
      const siblings = [...sheet.parentElement.children].filter((el) => el !== sheet);
      return { activeId: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
               anyInert: siblings.some((el) => el.inert) };
    }""")
    check(results, f"{viewport}: closing the council sheet restores focus and clears inert",
          focus_after_close["activeId"] == "council-btn" and not focus_after_close["anyInert"], focus_after_close)

    # Every role line and spoken bubble scanned clean.
    bad_bubbles = [t for t in bubble_texts + title_texts if secret_re.search(t or "")]
    check(results, f"{viewport}: every resident and officer line is free of sandbox, experiment, mission, tier and verifier wording",
          not bad_lines and not bad_bubbles and len(bubble_texts) >= 2, {"lines": len(wave), "badLines": bad_lines, "badBubbles": bad_bubbles})

    # Frame cost with residents and officers active in the city view (rule v127: p95, long frames, JS ms, draw calls).
    page.wait_for_timeout(400)
    city_cost = frame_budget(page, 1200)
    active_roles = roles_state(page)
    city_problem = frame_budget_problem(city_cost, 50, 1800)
    check(results, f"{viewport}: city stays within the frame budget with residents and officers active",
          not city_problem and bool(active_roles and len(active_roles["residents"]) == 4 and len(active_roles["officers"]) == 2),
          {**city_cost, "residents": 4, "officers": 2, **({"problem": city_problem} if city_problem else {})})

    # D. Residents and officers stay live in the follow camera; existing avatar flow still works.
    create_linked_avatar(page, "Mira", ["Care"])
    page.wait_for_timeout(150)
    page.keyboard.press("Escape")
    page.wait_for_timeout(250)
    page.wait_for_timeout(400)
    click(page, "#avatar-name-btn")
    page.wait_for_timeout(800)
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    follow = city_state(page)
    f1 = roles_state(page)
    page.wait_for_timeout(1300)
    f2 = roles_state(page)
    moved_roles = 0
    if f1 and f2:
        for a, b in zip(f1["residents"] + f1["officers"], f2["residents"] + f2["officers"]):
            if a["mode"] != b["mode"] or math.hypot(a["world"]["x"] - b["world"]["x"], a["world"]["z"] - b["world"]["z"]) > 0.2:
                moved_roles += 1
    check(results, f"{viewport}: residents and officers stay live in the follow camera",
          bool(follow and follow["following"] and follow["phase"] == "follow" and f1 and f2
               and all(r["inScene"] for r in f2["residents"] + f2["officers"]) and moved_roles >= 1),
          {"following": bool(follow and follow["following"]), "phase": follow and follow["phase"], "moved": moved_roles})
    follow_cost = frame_budget(page, 1200)
    follow_problem = frame_budget_problem(follow_cost, 40, 1200)
    check(results, f"{viewport}: follow camera stays within the frame budget with roles active",
          not follow_problem, {**follow_cost, "problem": follow_problem} if follow_problem else follow_cost)
    page.screenshot(path=str(shots / f"{viewport}-34-follow-roles.jpg"), type="jpeg", quality=80, timeout=30000)
    click(page, "#follow-leave-btn")
    page.wait_for_timeout(200)
    left = city_state(page)
    check(results, f"{viewport}: existing avatar flow still leaves the follow camera cleanly",
          bool(left and not left["following"] and left["phase"] == "city"), left and {"following": left["following"], "phase": left["phase"]})

    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
    check(results, f"{viewport}: world roles checks have no page errors", not real_errors, real_errors)
    context.close()
    return {"cityRoles": city_cost, "followRoles": follow_cost, "loopSeconds": loop_seconds}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument("--shots", default="")
    parser.add_argument("--only", default="", help="comma list of group labels")
    args = parser.parse_args()
    root = Path(args.root).resolve()
    shots = Path(args.shots).resolve() if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    else:
        tmp = Path(os.environ.get("TEMP", "/tmp")) / "sandbox-1a-shots"
        tmp.mkdir(parents=True, exist_ok=True)
        shots = tmp

    httpd, url = serve(root)
    results = []
    timings = {}
    groups = (("flow", run_flow_checks), ("blocked storage", run_blocked_storage),
              ("records", run_records_checks), ("city", run_city_checks),
              ("fallback and old records", run_fallback_and_legacy_checks),
              ("avatar world", run_avatar_world_checks), ("world roles", run_world_roles_checks))
    only = [g.strip() for g in args.only.split(",") if g.strip()]
    if only:
        groups = tuple(g for g in groups if g[0] in only)
    try:
        with sync_playwright() as p:
            # Use the machine GPU so headless rendering is not stuck on software GL.
            browser = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu"])
            for viewport in VIEWPORTS:
                for label, fn in groups:
                    try:
                        out = fn(browser, url, viewport, results, shots)
                        if label in ("flow", "avatar world", "world roles"):
                            timings[f"{viewport}:{label}"] = out
                    except Exception as err:  # noqa: BLE001 - report the first failure per group
                        traceback.print_exc()
                        check(results, f"{viewport}: {label} checks complete", False, str(err)[:200])
            browser.close()
    finally:
        httpd.shutdown()

    failures = [r for r in results if not r["ok"]]
    print(json.dumps({"root": str(root), "timings": timings, "total": len(results),
                      "failed": len(failures), "results": results}, indent=1))
    print(f"\n{len(results) - len(failures)}/{len(results)} checks passed", file=sys.stderr)
    for f in failures:
        print(f"FAIL: {f['name']} :: {f['detail']}", file=sys.stderr)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
