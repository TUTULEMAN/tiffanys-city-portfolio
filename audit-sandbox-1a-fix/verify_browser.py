"""Independent verifier browser checks for fix/sandbox-1a (c6f9aaa).

Runs against a static directory:
    python audit-sandbox-1a-fix/verify_browser.py --root . --json audit-sandbox-1a-fix/verify-after.json --shots audit-sandbox-1a-fix/screenshots/after

This script is written by the verifier and is separate from tests/browser_check.py.
It checks the 11 fixed items and regression areas by hand, at 1440x900 and 390x844.
External requests are blocked. The "before" tree (ed99ceb) is run with --only core
to prove that the fixed behaviors fail there.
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
from pathlib import Path

from playwright.sync_api import sync_playwright

STORAGE_KEY = "tiffanys-city.avatars.v1"
VIEWPORTS = {"desktop": {"width": 1440, "height": 900}, "mobile": {"width": 390, "height": 844}}
RESULTS = []
OPEN_CONTEXTS = []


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
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda err: errors.append("pageerror: " + str(err)))
    page.on("console", lambda msg: errors.append("console: " + msg.text) if msg.type == "error" else None)
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith("http://127.0.0.1")
               else route.abort())
    if blocked_storage:
        page.add_init_script("""
          Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get() { throw new DOMException('blocked', 'SecurityError'); }
          });
        """)
    OPEN_CONTEXTS.append(context)
    return context, page, errors


def real_errors(errors):
    return [e for e in errors if "ERR_FAILED" not in e and "net::" not in e]


def check(name, ok, detail=""):
    ok = bool(ok)
    print(("PASS " if ok else "FAIL ") + name, flush=True)
    RESULTS.append({"name": name, "ok": ok, "detail": detail})
    return ok


def wait_js(page, js, timeout_ms=4000, arg=None):
    deadline = time.time() + timeout_ms / 1000
    while time.time() < deadline:
        try:
            if page.evaluate(js, arg):
                return True
        except Exception:
            pass
        page.wait_for_timeout(100)
    try:
        return bool(page.evaluate(js, arg))
    except Exception:
        return False


def click_js(page, selector):
    page.evaluate("(sel) => { const el = document.querySelector(sel); if (el) { el.focus(); el.click(); } }", selector)


def set_input(page, selector, value):
    page.evaluate("([sel, val]) => { const el = document.querySelector(sel); if (!el) return; el.focus(); el.value = val; el.dispatchEvent(new Event('input', {bubbles:true})); }", [selector, value])


def set_select(page, selector, value):
    page.evaluate("([sel, val]) => { const el = document.querySelector(sel); if (!el) return; el.focus(); el.value = val; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); }", [selector, value])


def set_check(page, selector):
    page.evaluate("(sel) => { const el = document.querySelector(sel); if (!el) return; el.checked = true; el.dispatchEvent(new Event('change', {bubbles:true})); }", selector)


def press_enter(page, selector):
    page.evaluate("(sel) => { const el = document.querySelector(sel); if (!el) return; el.focus(); el.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true, cancelable:true})); }", selector)


def open_creator(page):
    click_js(page, "#avatar-open-btn")
    return wait_js(page, "() => !document.getElementById('avatar-modal').hidden", 3000)


def open_connect(page):
    click_js(page, "#agent-connect-btn")
    return wait_js(page, "() => !document.getElementById('connect-modal').hidden", 3000)


def active_id(page):
    return page.evaluate("() => document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'NONE'")


def inside(page, layer_id):
    return page.evaluate("""(layerId) => {
      const layer = document.getElementById(layerId);
      const a = document.activeElement;
      return Boolean(a && layer.contains(a));
    }""", layer_id)


def trap_check(page, viewport, layer_id, tag):
    n = page.evaluate("""(layerId) => {
      const layer = document.getElementById(layerId);
      return Array.from(layer.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
        .filter((el) => !el.disabled && el.getClientRects().length > 0).length;
    }""", layer_id)
    outside = []
    for _ in range(n + 4):
        page.keyboard.press("Tab")
        if not inside(page, layer_id):
            outside.append(active_id(page))
    for _ in range(4):
        page.keyboard.press("Shift+Tab")
        if not inside(page, layer_id):
            outside.append(active_id(page))
    check(f"{tag}: {viewport}: Tab/Shift+Tab stays in #{layer_id} ({n}+4 forward, 4 back)",
          len(outside) == 0, {"focusables": n, "outside": outside})
    # wrap both directions
    first = page.evaluate("""(layerId) => {
      const layer = document.getElementById(layerId);
      const items = Array.from(layer.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
        .filter((el) => !el.disabled && el.getClientRects().length > 0);
      window.__items = items;
      items[items.length - 1].focus();
      return { first: items[0].id, last: items[items.length - 1].id };
    }""", layer_id)
    page.keyboard.press("Tab")
    after_tab = active_id(page)
    page.evaluate("() => window.__items[0].focus()")
    page.keyboard.press("Shift+Tab")
    after_shift = active_id(page)
    check(f"{tag}: {viewport}: Tab wraps last->first and Shift+Tab wraps first->last in #{layer_id}",
          after_tab == first["first"] and after_shift == first["last"],
          {"first": first["first"], "last": first["last"], "afterTab": after_tab, "afterShiftTab": after_shift})


def inert_state(page, layer_id):
    return page.evaluate("""(layerId) => {
      const layer = document.getElementById(layerId);
      const sibs = Array.from(layer.parentElement.children).filter((el) => el !== layer);
      return {
        sibs: sibs.length,
        inertSibs: sibs.filter((el) => el.inert).length,
        topbarInert: Boolean(document.getElementById('topbar').inert),
        notInert: sibs.filter((el) => !el.inert && !['SCRIPT'].includes(el.tagName)).map((el) => el.id || el.tagName),
      };
    }""", layer_id)


def stored(page):
    return page.evaluate("(key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }", STORAGE_KEY)


def save_new_avatar(page, name, hair=None):
    click_js(page, "#avatar-new-btn")
    wait_js(page, "() => !document.getElementById('avatar-modal').hidden", 3000)
    set_input(page, "#av-name", name)
    if hair:
        set_select(page, "#av-hair-style", hair)
    click_js(page, "#avatar-save-btn")
    return wait_js(page, "() => document.getElementById('avatar-modal').hidden", 3000)


# ---------------------------------------------------------------- desktop core
def run_desktop_core(browser, url, shots, tag):
    vp = "desktop"
    context, page, errors = new_page(browser, vp)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(300)

    # item 10/8: trait help rendered once each, one cost note in page
    helps = page.evaluate("[...document.querySelectorAll('.trait-help')].map((p) => p.textContent.trim())")
    check(f"{tag}: {vp}: 5 trait help paragraphs rendered once each, none empty or duplicated",
          len(helps) == 5 and all(helps) and len(set(helps)) == 5, helps)
    check(f"{tag}: {vp}: one cost-note element and one cost-note sentence in page HTML",
          page.evaluate("document.querySelectorAll('#cost-note').length") == 1
          and page.content().count("Each extra avatar costs more") == 1,
          page.evaluate("document.querySelectorAll('#cost-note').length"))

    # item 1: focus trap avatar modal + inert
    opened = open_creator(page)
    check(f"{tag}: {vp}: avatar modal opens and focuses name input", opened and active_id(page) == "av-name", active_id(page))
    trap_check(page, vp, "avatar-modal", tag)
    inert = inert_state(page, "avatar-modal")
    check(f"{tag}: {vp}: background siblings + topbar are inert while avatar modal open",
          inert["sibs"] > 0 and inert["inertSibs"] == inert["sibs"] and inert["topbarInert"] and not inert["notInert"], inert)
    blocked_focus = page.evaluate("""() => {
      const el = document.getElementById('property-search');
      if (el) el.focus();
      return document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'NONE';
    }""")
    check(f"{tag}: {vp}: inert background cannot take focus",
          blocked_focus not in ("property-search",), blocked_focus)

    # item 1/2: Escape inside closes + restores focus
    page.keyboard.press("Escape")
    closed = wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    check(f"{tag}: {vp}: Escape inside avatar modal closes it and restores focus to #avatar-open-btn",
          closed and active_id(page) == "avatar-open-btn", {"closed": closed, "active": active_id(page)})
    check(f"{tag}: {vp}: background inert cleared after close",
          page.evaluate("!document.getElementById('topbar').inert"), page.evaluate("document.getElementById('topbar').inert"))

    # item 2: Escape after focus left (tab out / blur / forced background focus)
    open_creator(page)
    for _ in range(40):
        page.keyboard.press("Tab")
    still_inside = inside(page, "avatar-modal")
    page.evaluate("() => { const el = document.getElementById('property-search'); if (el) el.focus(); }")
    active_after_force = active_id(page)
    page.keyboard.press("Escape")
    closed2 = wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    check(f"{tag}: {vp}: after 40 Tabs focus stayed in modal and Escape still closes/restores",
          still_inside and closed2 and active_id(page) == "avatar-open-btn",
          {"stillInside": still_inside, "afterForceFocus": active_after_force, "closed": closed2,
           "active": active_id(page)})

    # avatar close button and backdrop restore focus
    open_creator(page)
    click_js(page, "#avatar-close-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    check(f"{tag}: {vp}: avatar Close button restores focus to opener", active_id(page) == "avatar-open-btn", active_id(page))
    open_creator(page)
    page.evaluate("document.getElementById('avatar-modal').click()")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    check(f"{tag}: {vp}: avatar backdrop click closes and restores focus", active_id(page) == "avatar-open-btn", active_id(page))

    # item 1: connect modal trap, inert, Escape inside, Escape after blur, restore
    opened = open_connect(page)
    check(f"{tag}: {vp}: connect modal opens and focuses disclaimer checkbox",
          opened and active_id(page) == "connect-understand", active_id(page))
    trap_check(page, vp, "connect-modal", tag)
    inert_c = inert_state(page, "connect-modal")
    check(f"{tag}: {vp}: background inert while connect modal open",
          inert_c["sibs"] > 0 and inert_c["inertSibs"] == inert_c["sibs"] and inert_c["topbarInert"], inert_c)
    page.keyboard.press("Escape")
    closedc = wait_js(page, "() => document.getElementById('connect-modal').hidden", 1500)
    check(f"{tag}: {vp}: Escape inside connect modal closes and restores focus",
          closedc and active_id(page) == "agent-connect-btn", {"closed": closedc, "active": active_id(page)})
    open_connect(page)
    page.evaluate("document.activeElement && document.activeElement.blur()")
    page.keyboard.press("Escape")
    closedc2 = wait_js(page, "() => document.getElementById('connect-modal').hidden", 1500)
    check(f"{tag}: {vp}: Escape after blur closes connect modal and restores focus",
          closedc2 and active_id(page) == "agent-connect-btn", {"closed": closedc2, "active": active_id(page)})
    open_connect(page)
    click_js(page, "#connect-close-btn")
    wait_js(page, "() => document.getElementById('connect-modal').hidden", 1500)
    check(f"{tag}: {vp}: connect Close button restores focus to opener", active_id(page) == "agent-connect-btn", active_id(page))

    # item 5/6: Enter in connect name, without provider / invalid, then valid -> creator; cancel restores
    open_connect(page)
    set_check(page, "#connect-understand")
    click_js(page, "#connect-continue-btn")
    wait_js(page, "() => !document.getElementById('connect-step-account').hidden", 2000)
    set_input(page, "#connect-name", "Pico")
    press_enter(page, "#connect-name")
    page.wait_for_timeout(200)
    no_provider = page.evaluate("""() => ({
      connectOpen: !document.getElementById('connect-modal').hidden,
      errHidden: document.getElementById('connect-error').hidden,
      err: document.getElementById('connect-error').textContent,
    })""")
    check(f"{tag}: {vp}: Enter without provider blocks and shows an error",
          no_provider["connectOpen"] and not no_provider["errHidden"] and "GitHub" in no_provider["err"], no_provider)
    click_js(page, '[data-provider="github"]')
    set_input(page, "#connect-name", "<bad>")
    press_enter(page, "#connect-name")
    page.wait_for_timeout(200)
    bad_name = page.evaluate("""() => ({
      connectOpen: !document.getElementById('connect-modal').hidden,
      errHidden: document.getElementById('connect-error').hidden,
      err: document.getElementById('connect-error').textContent,
    })""")
    check(f"{tag}: {vp}: Enter with invalid name blocks and shows an error",
          bad_name["connectOpen"] and not bad_name["errHidden"] and "Name" in bad_name["err"], bad_name)
    set_input(page, "#connect-name", "Pico")
    press_enter(page, "#connect-name")
    entered = wait_js(page, "() => !document.getElementById('avatar-modal').hidden", 2000)
    state = page.evaluate("""() => ({
      connectHidden: document.getElementById('connect-modal').hidden,
      name: document.getElementById('av-name').value,
      provider: document.getElementById('av-provider-line').textContent,
      providerHidden: document.getElementById('av-provider-line').hidden,
      active: document.activeElement && (document.activeElement.id || document.activeElement.tagName),
    })""")
    check(f"{tag}: {vp}: Enter in connect name opens creator with name, provider line and focus on name",
          entered and state["connectHidden"] and state["name"] == "Pico" and not state["providerHidden"]
          and "GitHub" in state["provider"] and "simulated" in state["provider"].lower() and state["active"] == "av-name",
          state)
    click_js(page, "#avatar-cancel-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    cancel_state = page.evaluate("""() => ({
      active: document.activeElement && (document.activeElement.id || document.activeElement.tagName),
      connectHidden: document.getElementById('connect-modal').hidden,
      topbarInert: document.getElementById('topbar').inert,
    })""")
    check(f"{tag}: {vp}: cancel after connect->creator restores focus to #agent-connect-btn, connect stays closed, inert cleared",
          cancel_state["active"] == "agent-connect-btn" and cancel_state["connectHidden"] and not cancel_state["topbarInert"],
          cancel_state)

    # connect -> creator -> Cancel restores in same flow (already above), now Save path via button
    open_connect(page)
    set_check(page, "#connect-understand")
    click_js(page, "#connect-continue-btn")
    wait_js(page, "() => !document.getElementById('connect-step-account').hidden", 2000)
    click_js(page, '[data-provider="google"]')
    set_input(page, "#connect-name", "Marina")
    click_js(page, "#connect-next-btn")
    wait_js(page, "() => !document.getElementById('avatar-modal').hidden", 2000)
    click_js(page, "#avatar-save-btn")
    saved_closed = wait_js(page, "() => document.getElementById('avatar-modal').hidden", 2000)
    save_state = page.evaluate("""() => ({
      active: document.activeElement && (document.activeElement.id || document.activeElement.tagName),
      topbar: document.getElementById('avatar-open-btn').textContent,
    })""")
    check(f"{tag}: {vp}: save after connect->creator closes modal and restores focus to #agent-connect-btn",
          saved_closed and save_state["active"] == "agent-connect-btn" and save_state["topbar"] == "Marina", save_state)

    # item 2: Connect reachable after saved avatar
    reach = page.evaluate("""() => {
      const el = document.getElementById('agent-connect-btn');
      const r = el.getBoundingClientRect();
      return { hidden: el.hidden, w: r.width, h: r.height, disabled: el.disabled };
    }""")
    check(f"{tag}: {vp}: Connect your agent stays visible after first avatar saved",
          not reach["hidden"] and reach["w"] > 0 and reach["h"] > 0 and not reach["disabled"], reach)
    open_connect(page)
    check(f"{tag}: {vp}: Connect your agent opens the connect modal after a saved avatar",
          page.evaluate("() => !document.getElementById('connect-modal').hidden"), "")
    click_js(page, "#connect-close-btn")
    wait_js(page, "() => document.getElementById('connect-modal').hidden", 1500)

    # item 9: stored record shape after save
    s = stored(page)
    avatar0 = s["avatars"][0] if s and s.get("avatars") else {}
    baby_keys = sorted(avatar0.get("baby", {}).keys())
    top_keys = sorted(avatar0.keys())
    prop_keys = sorted(avatar0.get("baby", {}).get("proportions", {}).keys())
    check(f"{tag}: {vp}: stored baby has only stage+proportions and record has expected keys",
          baby_keys == ["proportions", "stage"] and avatar0.get("baby", {}).get("stage") == "baby"
          and prop_keys == ["bodyScale", "eyeScale", "headScale", "limbScale"]
          and top_keys == ["baby", "createdAt", "design", "id", "personality", "provider", "stage"]
          and avatar0.get("stage") == "baby"
          and not any(k in avatar0.get("baby", {}) for k in ["skin", "hairStyle", "clothes", "name"]),
          {"babyKeys": baby_keys, "topKeys": top_keys, "propKeys": prop_keys,
           "recordBytes": len(json.dumps(avatar0)), "babyBytes": len(json.dumps(avatar0.get("baby", {})))})

    # item 3: second avatar + chip switch immediate + survives reload
    added = save_new_avatar(page, "Pico", hair="curly")
    s2 = stored(page)
    marina = next(a for a in s2["avatars"] if a["design"]["name"] == "Marina")
    pico = next(a for a in s2["avatars"] if a["design"]["name"] == "Pico")
    check(f"{tag}: {vp}: second avatar saved and active (Pico)",
          added and [a["design"]["name"] for a in s2["avatars"]] == ["Marina", "Pico"]
          and s2["activeId"] == pico["id"] and page.evaluate("document.getElementById('avatar-open-btn').textContent") == "Pico",
          [a["design"]["name"] for a in s2["avatars"]])
    open_creator(page)
    chips = page.evaluate("[...document.querySelectorAll('.avatar-chip')].map((c) => ({t: c.textContent, p: c.getAttribute('aria-pressed')}))")
    page.evaluate("""() => {
      const el = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina');
      el.focus(); el.click();
    }""")
    page.wait_for_timeout(150)
    sw = page.evaluate("""(key) => {
      const st = JSON.parse(localStorage.getItem(key));
      const active = st.avatars.find((a) => a.id === st.activeId);
      const chip = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina');
      return {
        topbar: document.getElementById('avatar-open-btn').textContent,
        storedActive: active && active.design.name,
        pressed: chip && chip.getAttribute('aria-pressed'),
        formName: document.getElementById('av-name').value,
        provider: document.getElementById('av-provider-line').textContent,
      };
    }""", STORAGE_KEY)
    check(f"{tag}: {vp}: chip click switches active avatar immediately (topbar, stored id, pressed, form)",
          sw["topbar"] == "Marina" and sw["storedActive"] == "Marina" and sw["pressed"] == "true"
          and sw["formName"] == "Marina" and "Google" in sw["provider"],
          {"chips": chips, **sw})
    click_js(page, "#avatar-close-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    page.reload(wait_until="load")
    page.wait_for_timeout(400)
    after_reload = page.evaluate("""(key) => {
      const st = JSON.parse(localStorage.getItem(key));
      const active = st.avatars.find((a) => a.id === st.activeId);
      return {
        topbar: document.getElementById('avatar-open-btn').textContent,
        storedActive: active && active.design.name,
        connectVisible: document.getElementById('agent-connect-btn').getBoundingClientRect().width > 0,
      };
    }""", STORAGE_KEY)
    check(f"{tag}: {vp}: switched avatar stays active after reload (topbar + stored id)",
          after_reload["topbar"] == "Marina" and after_reload["storedActive"] == "Marina" and after_reload["connectVisible"],
          after_reload)
    open_creator(page)
    reload_form = page.evaluate("""() => ({
      formName: document.getElementById('av-name').value,
      pressed: [...document.querySelectorAll('.avatar-chip')].filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.textContent),
    })""")
    check(f"{tag}: {vp}: panel after reload shows Marina loaded and Marina chip pressed",
          reload_form["formName"] == "Marina" and reload_form["pressed"] == ["Marina"], reload_form)

    # item 11: switcher listener count stable over 10 open/close cycles
    churn = page.evaluate("""() => {
      let clickAdds = 0;
      let switcherAdds = 0;
      const swEl = document.getElementById('avatar-switcher');
      const orig = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...rest) {
        if (type === 'click') { clickAdds += 1; if (this === swEl) switcherAdds += 1; }
        return orig.call(this, type, ...rest);
      };
      for (let i = 0; i < 10; i++) {
        document.getElementById('avatar-close-btn').click();
        document.getElementById('avatar-open-btn').click();
      }
      EventTarget.prototype.addEventListener = orig;
      return { clickAdds, switcherAdds, chipCount: document.querySelectorAll('.avatar-chip').length,
               modalOpen: !document.getElementById('avatar-modal').hidden };
    }""")
    check(f"{tag}: {vp}: 10 open/close cycles add 0 click listeners (delegated switcher)",
          churn["clickAdds"] == 0 and churn["switcherAdds"] == 0 and churn["chipCount"] == 2 and churn["modalOpen"], churn)
    page.evaluate("""() => {
      const el = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Pico');
      el.focus(); el.click();
    }""")
    page.wait_for_timeout(100)
    check(f"{tag}: {vp}: chip switch still works after 10 open/close cycles",
          page.evaluate("document.getElementById('avatar-open-btn').textContent") == "Pico",
          page.evaluate("document.getElementById('avatar-open-btn').textContent"))

    # item 8: cost note behaviour (edit existing hides, new extra shows, connect account shows, single node)
    edit_note = page.evaluate("""() => {
      const n = document.getElementById('cost-note');
      return { hidden: n.hidden, inAvatar: document.getElementById('avatar-modal').contains(n),
               count: document.querySelectorAll('#cost-note').length };
    }""")
    check(f"{tag}: {vp}: editing existing avatar hides the single cost note",
          edit_note["hidden"] and edit_note["inAvatar"] and edit_note["count"] == 1, edit_note)
    click_js(page, "#avatar-close-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    click_js(page, "#avatar-new-btn")
    wait_js(page, "() => !document.getElementById('avatar-modal').hidden", 3000)
    new_note = page.evaluate("""() => {
      const n = document.getElementById('cost-note');
      return { hidden: n.hidden, visible: !n.hidden && n.getBoundingClientRect().height > 0,
               inAvatar: document.getElementById('avatar-modal').contains(n),
               count: document.querySelectorAll('#cost-note').length, text: n.textContent.trim() };
    }""")
    check(f"{tag}: {vp}: new extra avatar shows single cost note in avatar modal",
          not new_note["hidden"] and new_note["visible"] and new_note["inAvatar"] and new_note["count"] == 1
          and "Each extra avatar costs" in new_note["text"], new_note)

    # item 7: SVG writes: sliders and name 0 writes, design selects write both previews
    open_creator(page)  # already open; harmless
    page.evaluate("""() => {
      window.__writes = 0; window.__chars = 0;
      const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      Object.defineProperty(Element.prototype, 'innerHTML', {
        configurable: true,
        get() { return desc.get.call(this); },
        set(v) {
          if (this.id === 'avatar-preview-adult' || this.id === 'avatar-preview-baby') {
            window.__writes += 1; window.__chars += String(v).length;
          }
          desc.set.call(this, v);
        },
      });
    }""")
    before_svg = page.evaluate("() => ({ a: document.getElementById('avatar-preview-adult').innerHTML, b: document.getElementById('avatar-preview-baby').innerHTML })")
    slider = page.evaluate("""() => {
      const out = {};
      const input = document.querySelector('[data-trait="curiosity"]');
      for (let i = 0; i < 100; i++) {
        input.value = String(i % 101);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      out.curiosity = document.querySelector('[data-trait-out="curiosity"]').textContent;
      for (const key of ['caution', 'sociability', 'persistence', 'creativity']) {
        const el = document.querySelector(`[data-trait="${key}"]`);
        for (let i = 0; i <= 20; i++) {
          el.value = String(i * 5);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
        out[key] = document.querySelector(`[data-trait-out="${key}"]`).textContent;
      }
      out.writes = window.__writes; out.chars = window.__chars;
      return out;
    }""")
    after_svg = page.evaluate("() => ({ a: document.getElementById('avatar-preview-adult').innerHTML, b: document.getElementById('avatar-preview-baby').innerHTML })")
    check(f"{tag}: {vp}: 100+ slider events write 0 SVGs, update all outputs, previews unchanged",
          slider["writes"] == 0 and slider["chars"] == 0 and slider["curiosity"] == "99"
          and slider["caution"] == "100" and slider["creativity"] == "100"
          and before_svg["a"] == after_svg["a"] and before_svg["b"] == after_svg["b"],
          {**slider, "sameAdult": before_svg["a"] == after_svg["a"], "sameBaby": before_svg["b"] == after_svg["b"]})
    page.evaluate("window.__writes = 0; window.__chars = 0;")
    name_ev = page.evaluate("""() => {
      const input = document.getElementById('av-name');
      for (let i = 0; i < 10; i++) {
        input.value = 'N' + i;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return { writes: window.__writes, chars: window.__chars };
    }""")
    check(f"{tag}: {vp}: 10 name events write 0 SVGs", name_ev["writes"] == 0 and name_ev["chars"] == 0, name_ev)
    page.evaluate("window.__writes = 0; window.__chars = 0;")
    for sel, val in [("#av-hair-style", "curly"), ("#av-hair-color", "auburn"), ("#av-body", "sturdy"),
                     ("#av-clothes", "sea-jacket"), ("#av-glasses", "round"), ("#av-skin", "espresso"),
                     ("#av-height", "tall")]:
        set_select(page, sel, val)
    sel_ev = page.evaluate("() => ({ writes: window.__writes, chars: window.__chars })")
    sel_svg = page.evaluate("() => ({ a: document.getElementById('avatar-preview-adult').innerHTML, b: document.getElementById('avatar-preview-baby').innerHTML })")
    check(f"{tag}: {vp}: 7 design selects write 14 SVGs (2 per select) and both previews change with new palette",
          sel_ev["writes"] == 14 and sel_ev["chars"] > 0
          and sel_svg["a"] != after_svg["a"] and sel_svg["b"] != after_svg["b"]
          and sel_svg["a"].startswith("<svg") and sel_svg["b"].startswith("<svg")
          and "#6b4229" in sel_svg["a"] and "#8a3b24" in sel_svg["a"] and "#4f6d7a" in sel_svg["a"]
          and "#6b4229" in sel_svg["b"] and "#8a3b24" in sel_svg["b"] and "#4f6d7a" in sel_svg["b"]
          and sel_svg["a"] != sel_svg["b"],
          {**sel_ev, "adultLen": len(sel_svg["a"]), "babyLen": len(sel_svg["b"]),
           "adultChanged": sel_svg["a"] != after_svg["a"], "babyChanged": sel_svg["b"] != after_svg["b"]})
    page.screenshot(path=str(shots / f"{tag}-{vp}-creator.png"))
    click_js(page, "#avatar-cancel-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)

    # item 8: cost note in connect account step
    open_connect(page)
    set_check(page, "#connect-understand")
    click_js(page, "#connect-continue-btn")
    wait_js(page, "() => !document.getElementById('connect-step-account').hidden", 2000)
    conn_note = page.evaluate("""() => {
      const n = document.getElementById('cost-note');
      const r = n.getBoundingClientRect();
      return { hidden: n.hidden, w: r.width, h: r.height, inConnect: document.getElementById('connect-modal').contains(n),
               count: document.querySelectorAll('#cost-note').length };
    }""")
    check(f"{tag}: {vp}: same single cost note visible in connect account step when avatars exist",
          not conn_note["hidden"] and conn_note["w"] > 0 and conn_note["inConnect"] and conn_note["count"] == 1
          and page.content().count("Each extra avatar costs more") == 1, conn_note)
    click_js(page, "#connect-close-btn")
    wait_js(page, "() => document.getElementById('connect-modal').hidden", 1500)

    # item 9: old full-baby record with stage adult still loads and normalizes
    old = page.evaluate("""(key) => {
      const st = JSON.parse(localStorage.getItem(key));
      const base = st.avatars[0];
      const oldRow = {
        id: 'av-old-1',
        stage: 'adult',
        design: { name: 'OldTimer', hairStyle: 'bun', hairColor: 'silver', bodyType: 'slim',
                  clothes: 'clay-tunic', glasses: 'square', skin: 'sand', height: 'short' },
        baby: { stage: 'adult', name: 'OldTimer', hairStyle: 'bun', hairColor: 'silver', bodyType: 'slim',
                clothes: 'clay-tunic', glasses: 'square', skin: 'green', height: 'short',
                proportions: { headScale: 1 } },
        personality: { curiosity: 12, caution: 34, sociability: 56, persistence: 78, creativity: 90 },
        provider: { id: 'github', simulated: true },
        createdAt: '2025-01-01T00:00:00.000Z',
      };
      localStorage.setItem(key, JSON.stringify({ version: 1, activeId: 'av-old-1', avatars: [oldRow, base] }));
      return true;
    }""", STORAGE_KEY)
    page.reload(wait_until="load")
    page.wait_for_timeout(400)
    old_loaded = page.evaluate("""(key) => {
      const st = JSON.parse(localStorage.getItem(key));
      return { topbar: document.getElementById('avatar-open-btn').textContent,
               storedActive: st.activeId, avatars: st.avatars.length };
    }""", STORAGE_KEY)
    check(f"{tag}: {vp}: old full-baby record (stage adult, hostile baby) loads after reload",
          old and old_loaded["topbar"] == "OldTimer" and old_loaded["storedActive"] == "av-old-1"
          and old_loaded["avatars"] == 2 and not real_errors(errors), old_loaded)
    normalized = page.evaluate("""async (key) => {
      const m = await import('./js/avatar.js');
      const st = m.loadStore(window.localStorage);
      const a = st.avatars.find((x) => x.id === 'av-old-1');
      return { stage: a && a.stage, babyStage: a && a.baby && a.baby.stage, babySkin: a && a.baby && a.baby.skin,
               babyLocks: a && a.baby && a.baby.hairStyle, headScale: a && a.baby && a.baby.proportions && a.baby.proportions.headScale,
               babyKeys: a ? Object.keys(a.baby) : [] };
    }""", STORAGE_KEY)
    check(f"{tag}: {vp}: old record normalizes to derived baby (stage baby, full design, BABY_PROPORTIONS)",
          normalized["stage"] == "baby" and normalized["babyStage"] == "baby" and normalized["babySkin"] == "sand"
          and normalized["babyLocks"] == "bun" and normalized["headScale"] == 1.55 and len(normalized["babyKeys"]) > 2,
          normalized)
    open_creator(page)
    check(f"{tag}: {vp}: old record opens in panel with its name",
          page.evaluate("document.getElementById('av-name').value") == "OldTimer",
          page.evaluate("document.getElementById('av-name').value"))
    click_js(page, "#avatar-close-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)

    errs = real_errors(errors)
    check(f"{tag}: {vp}: no console/page errors in desktop flows", not errs, errs)
    context.close()


# ---------------------------------------------------------------- blocked storage
def run_blocked_storage(browser, url, shots, tag, vp):
    context, page, errors = new_page(browser, vp, blocked_storage=True)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(300)
    fresh = page.evaluate("""() => {
      const vis = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      return { open: vis('avatar-open-btn'), connect: vis('agent-connect-btn'),
               overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }""")
    opened = open_creator(page)
    set_input(page, "#av-name", "NoStore")
    click_js(page, "#avatar-save-btn")
    page.wait_for_timeout(200)
    msg = page.evaluate("""() => {
      const err = document.getElementById('avatar-error');
      return { modalOpen: !document.getElementById('avatar-modal').hidden, errHidden: err.hidden,
               text: err.textContent, errVisible: err.getBoundingClientRect().height > 0 };
    }""")
    check(f"{tag}: blocked localStorage ({vp}): no load error, creator opens, clear save message shown",
          opened and msg["modalOpen"] is True and not msg["errHidden"] and msg["errVisible"]
          and "storage" in msg["text"].lower() and "before" not in msg["text"].lower()
          and fresh["open"] and fresh["connect"] and not fresh["overflow"],
          {"fresh": fresh, **msg})
    click_js(page, "#avatar-cancel-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    conn_opened = open_connect(page)
    set_check(page, "#connect-understand")
    click_js(page, "#connect-continue-btn")
    account_ok = wait_js(page, "() => !document.getElementById('connect-step-account').hidden", 2000)
    check(f"{tag}: blocked localStorage ({vp}): connect button opens modal and account step works",
          conn_opened and account_ok, {"connOpened": conn_opened, "account": account_ok})
    page.screenshot(path=str(shots / f"{tag}-{vp}-blocked.png"))
    click_js(page, "#connect-close-btn")
    errs = real_errors(errors)
    check(f"{tag}: blocked localStorage ({vp}): no page errors", not errs, errs)
    context.close()


# ---------------------------------------------------------------- mobile layout
def run_mobile(browser, url, shots, tag):
    vp = "mobile"
    context, page, errors = new_page(browser, vp)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(300)
    fresh = page.evaluate("""() => {
      const ids = ['avatar-open-btn', 'agent-connect-btn'];
      const rs = ids.map((id) => document.getElementById(id).getBoundingClientRect());
      const overlap = !(rs[0].right <= rs[1].left || rs[1].right <= rs[0].left || rs[0].bottom <= rs[1].top || rs[1].bottom <= rs[0].top);
      return { visible: rs.every((r) => r.width > 0 && r.height > 0), overlap,
               overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }""")
    check(f"{tag}: {vp}: fresh page buttons visible, no overlap, no horizontal scroll",
          fresh["visible"] and not fresh["overlap"] and not fresh["overflow"], fresh)
    page.screenshot(path=str(shots / f"{tag}-{vp}-fresh.png"))

    opened = open_creator(page)
    page.wait_for_timeout(150)
    modal = page.evaluate("""() => {
      const card = document.querySelector('#avatar-modal .onboarding-card');
      const cr = card.getBoundingClientRect();
      const ids = ['av-name', 'av-hair-style', 'av-hair-color', 'av-body', 'av-clothes', 'av-glasses',
                   'av-skin', 'av-height', 'trait-curiosity', 'trait-caution', 'trait-sociability',
                   'trait-persistence', 'trait-creativity', 'avatar-cancel-btn', 'avatar-save-btn'];
      const res = {};
      for (const id of ids) {
        const el = document.getElementById(id);
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        res[id] = r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= window.innerWidth + 1;
      }
      card.scrollTop = 0;
      return { cardLeft: cr.left, cardRight: cr.right, cardWidth: cr.width, scrollH: card.scrollHeight,
               clientH: card.clientHeight, fields: res,
               overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }""")
    reachable = all(modal["fields"].values())
    check(f"{tag}: {vp}: creator card fits width, all 13 fields + Save/Cancel reachable, no horizontal scroll",
          opened and modal["cardLeft"] >= 0 and modal["cardRight"] <= 390 + 1 and reachable and not modal["overflow"],
          {"card": [modal["cardLeft"], modal["cardRight"]], "scrollH": modal["scrollH"], "clientH": modal["clientH"],
           "unreachable": [k for k, v in modal["fields"].items() if not v], "overflow": modal["overflow"]})
    page.screenshot(path=str(shots / f"{tag}-{vp}-creator.png"))
    # quick trap + escape on mobile
    outside = 0
    for _ in range(22):
        page.keyboard.press("Tab")
        if not inside(page, "avatar-modal"):
            outside += 1
    for _ in range(4):
        page.keyboard.press("Shift+Tab")
        if not inside(page, "avatar-modal"):
            outside += 1
    page.keyboard.press("Escape")
    closed = wait_js(page, "() => document.getElementById('avatar-modal').hidden", 1500)
    check(f"{tag}: {vp}: avatar modal traps Tab both directions and Escape closes/restores",
          outside == 0 and closed and active_id(page) == "avatar-open-btn",
          {"outside": outside, "closed": closed, "active": active_id(page)})

    # connect modal layout
    opened_c = open_connect(page)
    conn = page.evaluate("""() => {
      const card = document.querySelector('#connect-modal .onboarding-card');
      const cr = card.getBoundingClientRect();
      return { left: cr.left, right: cr.right, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }""")
    set_check(page, "#connect-understand")
    click_js(page, "#connect-continue-btn")
    wait_js(page, "() => !document.getElementById('connect-step-account').hidden", 2000)
    acct = page.evaluate("""() => {
      const ids = ['connect-back-btn', 'connect-next-btn', 'connect-name'];
      const res = {};
      for (const id of ids) {
        const el = document.getElementById(id);
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        res[id] = r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= window.innerWidth + 1;
      }
      const prov = [...document.querySelectorAll('[data-provider]')].map((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= window.innerWidth + 1;
      });
      return { res, prov, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }""")
    check(f"{tag}: {vp}: connect modal fits width, account controls reachable, no horizontal scroll",
          opened_c and conn["left"] >= 0 and conn["right"] <= 390 + 1 and not conn["overflow"] and not acct["overflow"]
          and all(acct["res"].values()) and all(acct["prov"]), {"conn": conn, **acct})
    page.screenshot(path=str(shots / f"{tag}-{vp}-connect-account.png"))
    click_js(page, "#connect-close-btn")

    # saved topbar mobile with a long name
    click_js(page, "#avatar-new-btn")
    wait_js(page, "() => !document.getElementById('avatar-modal').hidden", 3000)
    set_input(page, "#av-name", "Maximiliana Alexandrina")
    click_js(page, "#avatar-save-btn")
    wait_js(page, "() => document.getElementById('avatar-modal').hidden", 3000)
    saved = page.evaluate("""() => {
      const ids = ['avatar-open-btn', 'agent-connect-btn', 'avatar-new-btn'];
      const rs = ids.map((id) => { const el = document.getElementById(id); const r = el.getBoundingClientRect(); return { id, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, hidden: el.hidden }; });
      const overlaps = [];
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i], b = rs[j];
        if (!a.hidden && !b.hidden && !(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t)) overlaps.push([a.id, b.id]);
      }
      return { rs, overlaps, overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
               topbar: document.getElementById('avatar-open-btn').textContent,
               connectVisible: rs[1].w > 0 };
    }""")
    check(f"{tag}: {vp}: saved topbar (23-char name + Connect + New avatar) has no overlap/overflow",
          not saved["overlaps"] and not saved["overflow"] and saved["connectVisible"]
          and saved["topbar"] == "Maximiliana Alexandrina", saved)
    page.screenshot(path=str(shots / f"{tag}-{vp}-saved.png"))

    errs = real_errors(errors)
    check(f"{tag}: {vp}: no console/page errors in mobile flows", not errs, errs)
    context.close()


# ---------------------------------------------------------------- city regression
def sheet_state(page):
    return page.evaluate("""() => {
      const sheet = document.getElementById('detail-sheet');
      return { open: sheet.classList.contains('is-open'), aria: sheet.getAttribute('aria-hidden'),
               title: document.getElementById('detail-title').textContent };
    }""")


def wait_sheet(page, open_expected=True, timeout_ms=30000):
    deadline = time.time() + timeout_ms / 1000
    state = sheet_state(page)
    while time.time() < deadline:
        if state["open"] == open_expected and (state["aria"] == "false") == open_expected:
            return state
        page.wait_for_timeout(200)
        state = sheet_state(page)
    return state


def run_city(browser, url, shots, tag):
    vp = "desktop"
    context, page, errors = new_page(browser, vp)
    page.goto(url, wait_until="load", timeout=30000)
    page.wait_for_timeout(600)
    phase0 = page.evaluate("document.getElementById('viewport').dataset.phase")
    page.keyboard.press("Enter")
    entered = False
    for _ in range(80):
        page.wait_for_timeout(250)
        phase = page.evaluate("document.getElementById('viewport').dataset.phase")
        if phase in ("diving", "city"):
            entered = True
        if phase == "city":
            break
    phase = page.evaluate("document.getElementById('viewport').dataset.phase")
    check(f"{tag}: city entry works", entered and phase == "city", f"{phase0} -> {phase}")
    page.wait_for_timeout(800)
    page.mouse.click(850, 450)
    state = wait_sheet(page, True, 30000)
    check(f"{tag}: building click opens field notebook",
          state["open"] and state["aria"] == "false" and state["title"].strip() and state["title"] != "Cedar Lakehouse Study", state)
    page.screenshot(path=str(shots / f"{tag}-city-notebook.png"))
    # blueprint from notebook
    bp = {"clicked": False, "open": False, "hasSvg": False, "closed": False}
    try:
        click_js(page, "#open-blueprint-btn")
        bp["clicked"] = True
        page.wait_for_timeout(400)
        bp["open"] = page.evaluate("document.getElementById('blueprint-overlay').classList.contains('is-open') && document.getElementById('blueprint-overlay').getAttribute('aria-hidden') === 'false'")
        bp["hasSvg"] = page.evaluate("!!document.querySelector('#blueprint-canvas-wrap svg')")
        click_js(page, "#close-blueprint-btn")
        page.wait_for_timeout(200)
        bp["closed"] = page.evaluate("!document.getElementById('blueprint-overlay').classList.contains('is-open') && document.getElementById('blueprint-overlay').getAttribute('aria-hidden') === 'true'")
        page.screenshot(path=str(shots / f"{tag}-city-blueprint.png"))
    except Exception as err:  # noqa: BLE001
        bp["error"] = str(err)[:160]
    check(f"{tag}: architectural blueprint opens with SVG and closes", bp["open"] and bp["hasSvg"] and bp["closed"], bp)
    # close notebook with Escape
    page.keyboard.press("Escape")
    closed = wait_sheet(page, False, 3000)
    check(f"{tag}: Escape closes field notebook", not closed["open"] and closed["aria"] == "true", closed)
    # property search A1
    page.evaluate("""() => {
      const input = document.getElementById('property-search');
      input.focus(); input.value = 'A1';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }""")
    search_state = wait_sheet(page, True, 30000)
    search_text = page.evaluate("() => (document.getElementById('search-results') || {}).textContent || ''")
    check(f"{tag}: property search A1 opens Cedar Lakehouse Study notebook",
          search_state["open"] and search_state["title"] == "Cedar Lakehouse Study" and "Cedar Lakehouse Study" in search_text,
          {**search_state, "results": search_text[:80]})
    page.screenshot(path=str(shots / f"{tag}-city-search.png"))
    # timeline
    tl = {"open": False, "items": 0, "closed": False}
    try:
        click_js(page, "#timeline-btn")
        page.wait_for_timeout(300)
        tl["open"] = page.evaluate("document.getElementById('timeline-sheet').classList.contains('is-open') && document.getElementById('timeline-sheet').getAttribute('aria-hidden') === 'false'")
        tl["items"] = page.evaluate("document.querySelectorAll('#timeline-list li, #timeline-list > *').length")
        click_js(page, "#close-timeline-btn")
        page.wait_for_timeout(200)
        tl["closed"] = page.evaluate("!document.getElementById('timeline-sheet').classList.contains('is-open')")
        page.screenshot(path=str(shots / f"{tag}-city-timeline.png"))
    except Exception as err:  # noqa: BLE001
        tl["error"] = str(err)[:160]
    check(f"{tag}: timeline opens with 11 items and closes", tl["open"] and tl["items"] == 11 and tl["closed"], tl)
    errs = real_errors(errors)
    check(f"{tag}: city checks have no console/page errors", not errs, errs)
    context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default=".")
    parser.add_argument("--shots", default="")
    parser.add_argument("--json", default="")
    parser.add_argument("--tag", default="after")
    parser.add_argument("--only", default="all", choices=["all", "core"])
    args = parser.parse_args()
    root = Path(args.root).resolve()
    shots = Path(args.shots).resolve() if args.shots else Path(os.environ.get("TEMP", "/tmp")) / "verify-shots"
    shots.mkdir(parents=True, exist_ok=True)
    httpd, url = serve(root)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for label, fn in (("desktop core", lambda: run_desktop_core(browser, url, shots, args.tag)),
                              ("blocked desktop", lambda: run_blocked_storage(browser, url, shots, args.tag, "desktop")),
                              ("mobile", lambda: run_mobile(browser, url, shots, args.tag)),
                              ("blocked mobile", lambda: run_blocked_storage(browser, url, shots, args.tag, "mobile"))):
                try:
                    fn()
                except Exception as err:  # noqa: BLE001
                    check(f"{args.tag}: group '{label}' completed", False, str(err)[:240])
                finally:
                    while OPEN_CONTEXTS:
                        try:
                            OPEN_CONTEXTS.pop().close()
                        except Exception:
                            pass
            if args.only == "all":
                try:
                    run_city(browser, url, shots, args.tag)
                except Exception as err:  # noqa: BLE001
                    check(f"{args.tag}: group 'city' completed", False, str(err)[:240])
                finally:
                    while OPEN_CONTEXTS:
                        try:
                            OPEN_CONTEXTS.pop().close()
                        except Exception:
                            pass
            browser.close()
    finally:
        httpd.shutdown()
    failures = [r for r in RESULTS if not r["ok"]]
    payload = {"root": str(root), "tag": args.tag, "total": len(RESULTS), "failed": len(failures), "results": RESULTS}
    if args.json:
        Path(args.json).write_text(json.dumps(payload, indent=1), encoding="utf-8")
    print(json.dumps({"tag": args.tag, "total": len(RESULTS), "failed": len(failures)}))
    print(f"\n{len(RESULTS) - len(failures)}/{len(RESULTS)} checks passed", file=sys.stderr)
    for f in failures:
        print(f"FAIL: {f['name']} :: {str(f['detail'])[:200]}", file=sys.stderr)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
