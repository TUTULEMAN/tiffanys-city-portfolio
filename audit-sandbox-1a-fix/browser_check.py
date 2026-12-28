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
from pathlib import Path

from playwright.sync_api import sync_playwright

STORAGE_KEY = "tiffanys-city.avatars.v1"
VIEWPORTS = {"desktop": {"width": 1440, "height": 900}, "mobile": {"width": 390, "height": 844}}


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
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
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
    return context, page, errors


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
      return Boolean(a && layer.contains(a));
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
    context, page, errors = new_page(browser, viewport)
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
    context, page, errors = new_page(browser, viewport, blocked_storage=True)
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
    context, page, errors = new_page(browser, viewport)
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
                                  ("city", run_city_checks)):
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
