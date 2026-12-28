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
import os
import socketserver
import sys
import threading
import time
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


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve(root):
    handler = functools.partial(QuietHandler, directory=str(root))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/index.html"


def new_page(browser, viewport, blocked_storage=False):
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


def save_avatar(page, name, hair=None, new=False):
    if new:
        click(page, "#avatar-new-btn")
        page.wait_for_selector("#avatar-modal:not([hidden])")
    else:
        open_creator(page)
    page.fill("#av-name", name)
    if hair:
        page.select_option("#av-hair-style", hair)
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


def slider_cost_check(page, viewport, results):
    open_creator(page)
    page.evaluate("""() => {
      window.__writes = 0;
      window.__chars = 0;
      const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      Object.defineProperty(Element.prototype, 'innerHTML', {
        configurable: true,
        get() { return desc.get.call(this); },
        set(v) {
          if (this.id === 'avatar-preview-adult' || this.id === 'avatar-preview-baby') {
            window.__writes += 1;
            window.__chars += String(v).length;
          }
          desc.set.call(this, v);
        },
      });
    }""")
    adult_before = page.inner_html("#avatar-preview-adult")
    baby_before = page.inner_html("#avatar-preview-baby")

    slider = page.evaluate("""() => {
      const input = document.querySelector('[data-trait="curiosity"]');
      const t0 = performance.now();
      for (let i = 0; i < 100; i++) {
        input.value = String(i % 101);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return { ms: performance.now() - t0, writes: window.__writes, chars: window.__chars,
               out: document.querySelector('[data-trait-out="curiosity"]').textContent };
    }""")
    check(results, f"{viewport}: 100 personality slider events write 0 SVGs",
          slider["writes"] == 0 and slider["chars"] == 0, slider)
    check(results, f"{viewport}: slider updates its text output", slider["out"] == "99", slider["out"])

    page.evaluate("window.__writes = 0; window.__chars = 0;")
    name_events = page.evaluate("""() => {
      const input = document.getElementById('av-name');
      for (let i = 0; i < 10; i++) {
        input.value = 'Marina' + i;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return { writes: window.__writes, chars: window.__chars };
    }""")
    check(results, f"{viewport}: 10 name events write 0 SVGs",
          name_events["writes"] == 0 and name_events["chars"] == 0, name_events)

    page.evaluate("window.__writes = 0; window.__chars = 0;")
    page.select_option("#av-hair-style", "curly")
    page.select_option("#av-skin", "espresso")
    select_events = page.evaluate("({writes: window.__writes, chars: window.__chars})")
    adult_after = page.inner_html("#avatar-preview-adult")
    baby_after = page.inner_html("#avatar-preview-baby")
    check(results, f"{viewport}: design select changes rebuild both previews exactly twice (2 SVGs per field)",
          select_events["writes"] == 4 and select_events["chars"] > 0, select_events)
    check(results, f"{viewport}: both previews change when a design field changes",
          adult_after != adult_before and baby_after != baby_before,
          f"adultChanged={adult_after != adult_before} babyChanged={baby_after != baby_before}")
    check(results, f"{viewport}: previews are valid SVGs with adult and baby geometry",
          adult_after.startswith("<svg") and baby_after.startswith("<svg")
          and len(adult_after) > 500 and len(baby_after) > 500,
          f"adult={len(adult_after)} baby={len(baby_after)}")

    # Trait help is rendered from PERSONALITY_TRAITS (5 paragraphs, one per trait).
    helps = page.evaluate("[...document.querySelectorAll('.trait-help')].map((p) => p.textContent)")
    check(results, f"{viewport}: 5 trait help paragraphs are rendered", len(helps) == 5, len(helps))
    return slider


def run_flow_checks(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)

    # 1. Fresh state: both entry buttons visible, no horizontal overflow.
    fresh = page.evaluate("""() => {
      const a = document.getElementById('avatar-open-btn').getBoundingClientRect();
      const b = document.getElementById('agent-connect-btn').getBoundingClientRect();
      const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      return {
        open: visible(document.getElementById('avatar-open-btn')),
        connect: visible(document.getElementById('agent-connect-btn')),
        overlap: !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    }""")
    check(results, f"{viewport}: fresh page shows both onboarding buttons without overlap/overflow",
          fresh["open"] and fresh["connect"] and not fresh["overlap"] and not fresh["overflow"], fresh)
    page.screenshot(path=str(shots / f"{viewport}-01-fresh.png"))

    # 2. Focus trap + Escape on the avatar modal.
    open_creator(page)
    tab_trap_check(page, viewport, results, "avatar-modal", "#avatar-open-btn", 16, 4)

    # 3. Focus trap + Escape on the connect modal.
    click(page, "#agent-connect-btn")
    page.wait_for_selector("#connect-modal:not([hidden])")
    tab_trap_check(page, viewport, results, "connect-modal", "#agent-connect-btn", 8, 3)

    # 4. Connect -> creator -> Enter to continue, Cancel restores focus to opener.
    click(page, "#agent-connect-btn")
    page.wait_for_selector("#connect-modal:not([hidden])")
    page.check("#connect-understand")
    click(page, "#connect-continue-btn")
    page.wait_for_selector("#connect-step-account:not([hidden])")
    click(page, '[data-provider="github"]')
    page.fill("#connect-name", "Pico")
    page.press("#connect-name", "Enter")
    entered = page.evaluate("""() => ({
      avatarOpen: !document.getElementById('avatar-modal').hidden,
      connectOpen: !document.getElementById('connect-modal').hidden,
      name: document.getElementById('av-name').value,
      provider: document.getElementById('av-provider-line').textContent,
    })""")
    check(results, f"{viewport}: Enter in connect name opens the creator with the name",
          entered["avatarOpen"] and not entered["connectOpen"] and entered["name"] == "Pico"
          and "GitHub" in entered["provider"] and "demo" not in entered["provider"].lower(), entered)
    page.screenshot(path=str(shots / f"{viewport}-02-creator-from-connect.png"))
    click(page, "#avatar-cancel-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")
    focus_after_cancel = page.evaluate("document.activeElement && document.activeElement.id")
    check(results, f"{viewport}: Cancel after connect->creator restores focus to #agent-connect-btn",
          focus_after_cancel == "agent-connect-btn", focus_after_cancel)
    check(results, f"{viewport}: connect modal stays closed after creator cancel",
          page.evaluate("document.getElementById('connect-modal').hidden"))
    check(results, f"{viewport}: background is not inert after closing the creator",
          page.evaluate("!document.getElementById('topbar').inert"))

    # 5. Connect -> creator -> save restores focus to the opener too.
    click(page, "#agent-connect-btn")
    page.wait_for_selector("#connect-modal:not([hidden])")
    page.check("#connect-understand")
    click(page, "#connect-continue-btn")
    click(page, '[data-provider="google"]')
    page.fill("#connect-name", "Marina")
    click(page, "#connect-next-btn")
    page.wait_for_selector("#avatar-modal:not([hidden])")
    click(page, "#avatar-save-btn")
    page.wait_for_selector("#avatar-modal", state="hidden")
    focus_after_save = page.evaluate("document.activeElement && document.activeElement.id")
    check(results, f"{viewport}: Save after connect->creator restores focus to #agent-connect-btn",
          focus_after_save == "agent-connect-btn", focus_after_save)

    # 6. Connect stays reachable after the first avatar.
    after_first = page.evaluate("""() => {
      const el = document.getElementById('agent-connect-btn');
      const r = el.getBoundingClientRect();
      const open = document.getElementById('avatar-open-btn');
      return { hidden: el.hidden, visible: r.width > 0 && r.height > 0, openText: open.textContent,
               newVisible: !document.getElementById('avatar-new-btn').hidden,
               overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }""")
    check(results, f"{viewport}: Connect your agent stays reachable after first avatar",
          not after_first["hidden"] and after_first["visible"], after_first)
    check(results, f"{viewport}: saved avatar name is on the top-left button",
          after_first["openText"] == "Marina" and after_first["newVisible"], after_first)
    check(results, f"{viewport}: saved state has no horizontal overflow", not after_first["overflow"], after_first)

    # 7. Cost note: one element, shown before adding an extra avatar, absent for existing edit.
    click(page, "#avatar-new-btn")
    page.wait_for_selector("#avatar-modal:not([hidden])")
    cost = page.evaluate("""() => {
      const note = document.getElementById('cost-note');
      return {
        notes: document.querySelectorAll('#cost-note').length,
        visible: Boolean(note && !note.hidden),
        inModal: Boolean(note && document.getElementById('avatar-modal').contains(note)),
        text: note ? note.textContent.trim() : '',
      };
    }""")
    check(results, f"{viewport}: single cost note shows for a new extra avatar",
          cost["notes"] == 1 and cost["visible"] and cost["inModal"] and "Each extra avatar costs" in cost["text"], cost)
    click(page, "#avatar-cancel-btn")

    # 8. Add a second avatar, then switch with a chip: active changes immediately.
    save_avatar(page, "Pico", hair="curly", new=True)
    saved = page.evaluate("""(key) => {
      const s = JSON.parse(localStorage.getItem(key));
      return { names: s.avatars.map((a) => a.design.name), activeId: s.activeId,
               topbar: document.getElementById('avatar-open-btn').textContent };
    }""", STORAGE_KEY)
    check(results, f"{viewport}: second avatar saved and active", saved["names"] == ["Marina", "Pico"]
          and saved["topbar"] == "Pico", saved)

    click(page, "#avatar-open-btn")
    page.wait_for_selector("#avatar-modal:not([hidden])")
    page.evaluate("() => { const el = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina'); el.focus(); el.click(); }")
    switched = page.evaluate("""(key) => {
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
          switched["topbar"] == "Marina" and switched["storedActive"] == "Marina"
          and switched["pressed"] == "true" and switched["formName"] == "Marina", switched)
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

    # 9. No per-open click listener churn on the avatar switcher.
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
    check(results, f"{viewport}: 10 open/close cycles add no click listeners (delegated switcher)",
          churn == 0, f"clickListenersAdded={churn}")

    # 10. Cost note inside connect account step is the same single element; note for 2 avatars.
    click(page, "#agent-connect-btn")
    page.wait_for_selector("#connect-modal:not([hidden])")
    page.check("#connect-understand")
    click(page, "#connect-continue-btn")
    page.wait_for_selector("#connect-step-account:not([hidden])")
    connect_cost = page.evaluate("""() => {
      const note = document.getElementById('cost-note');
      return {
        visible: Boolean(note && !note.hidden),
        inModal: Boolean(note && document.getElementById('connect-modal').contains(note)),
        notes: document.querySelectorAll('#cost-note').length,
      };
    }""")
    check(results, f"{viewport}: same single cost note appears in connect account step for extra avatar",
          connect_cost["visible"] and connect_cost["inModal"] and connect_cost["notes"] == 1, connect_cost)
    page.screenshot(path=str(shots / f"{viewport}-03-connect-account.png"))
    click(page, "#connect-close-btn")
    page.wait_for_selector("#connect-modal", state="hidden")

    # 11. Slider cost + preview updates.
    page.evaluate("localStorage.clear()")
    page.reload(wait_until="load")
    page.evaluate("""() => {
      for (const l of []) {}
    }""")
    slider = slider_cost_check(page, viewport, results)
    page.screenshot(path=str(shots / f"{viewport}-04-creator.png"))
    click(page, "#avatar-cancel-btn")

    # Page errors so far (ignore failed external font requests blocked on purpose).
    real_errors = [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]
    check(results, f"{viewport}: no page errors in the onboarding flows", not real_errors, real_errors)
    context.close()
    return slider


def run_blocked_storage(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport, blocked_storage=True)
    page.goto(url, wait_until="load", timeout=30000)
    state = page.evaluate("""() => ({
      openVisible: document.getElementById('avatar-open-btn').getBoundingClientRect().width > 0,
      connectVisible: document.getElementById('agent-connect-btn').getBoundingClientRect().width > 0,
    })""")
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
    click(page, "#agent-connect-btn")
    connect_open = page.evaluate("!document.getElementById('connect-modal').hidden")
    check(results, f"{viewport}: blocked localStorage still opens the connect modal", connect_open, connect_open)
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
        state = wait_sheet(page, True, 30000)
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
    search_state = wait_sheet(page, True, 30000)
    search = page.evaluate("""() => (document.getElementById('search-results') || {}).textContent || ''""")
    check(results, f"{viewport}: property search A1 opens Cedar Lakehouse Study in the notebook",
          search_state["open"] and search_state["aria"] == "false"
          and search_state["title"] == "Cedar Lakehouse Study" and "Cedar Lakehouse Study" in search,
          {**search_state, "results": search[:80]})
    check(results, f"{viewport}: city checks have no page errors",
          not [e for e in errors if "ERR_FAILED" not in e and "net::" not in e], errors)
    context.close()


def run_records_checks(browser, url, viewport, results, shots):
    context, page, errors, logs, requests = new_page(browser, viewport)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(300)

    # Two stored avatars: Marina from the main button, Pico from "+ New avatar".
    save_avatar(page, "Marina")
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
    check(results, f"{viewport}: ID card shows name, derived DOB, provider, design and issued city",
          "Marina" in text and dob is not None and dob in text and "Not connected (local only)" in text
          and "Sand tee" in text and "Tiffany's City" in text and "Issued in" in text,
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
    expected_labels = ["Name", "Date of birth", "Stage", "Proportions", "Provider", "Record ID"]
    check(results, f"{viewport}: birth certificate lists name, DOB, stage, proportions, provider and record id",
          cert["labels"] == expected_labels and "Marina" in cert["text"] and dob is not None and dob in cert["text"]
          and "Baby" in cert["text"] and "×1.55" in cert["text"] and "×0.62" in cert["text"]
          and "×1.35" in cert["text"] and "×0.70" in cert["text"]
          and "Not connected (local only)" in cert["text"] and marina is not None and marina["id"] in cert["text"],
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

    # --- Multi-avatar copy: creator and connect flow ---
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
    click_if(page, "#agent-connect-btn")
    page.wait_for_timeout(80)
    page.check("#connect-understand")
    click_if(page, "#connect-continue-btn")
    page.wait_for_timeout(80)
    cost_connect = page.evaluate("""() => {
      const note = document.getElementById('cost-note');
      return { visible: Boolean(note && !note.hidden), text: note ? note.textContent : '',
               inConnect: Boolean(note && document.getElementById('connect-modal').contains(note)) };
    }""")
    check(results, f"{viewport}: connect flow shows the same donated-capacity copy",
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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument("--shots", default="")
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
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for viewport in VIEWPORTS:
                for label, fn in (("flow", run_flow_checks), ("blocked storage", run_blocked_storage),
                                  ("records", run_records_checks), ("city", run_city_checks)):
                    try:
                        out = fn(browser, url, viewport, results, shots)
                        if label == "flow":
                            timings[viewport] = out
                    except Exception as err:  # noqa: BLE001 - report the first failure per group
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
