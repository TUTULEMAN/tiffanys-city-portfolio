"""Probe: js/inert.js load order, single fetch, and inert/focus behavior for both consumers."""
import functools
import http.server
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
AUDIT = Path(__file__).resolve().parent


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128


def serve(root):
    handler = functools.partial(QuietHandler, directory=str(root))
    httpd = Server(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/index.html"


def run():
    httpd, url = serve(ROOT)
    out = {}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu"])
            context = browser.new_context(viewport={"width": 1440, "height": 900})
            page = context.new_page()
            page.set_default_timeout(20000)
            errors = []
            page.on("pageerror", lambda err: errors.append("pageerror: " + str(err)))
            page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
            page.goto(url)
            ready = False
            for _ in range(80):
                page.wait_for_timeout(250)
                st = page.evaluate("() => (window.CityLife && window.CityLife.getState) ? window.CityLife.getState() : null")
                roles = st.get("roles") if st else None
                if roles and len(roles.get("residents") or []) == 4 and len(roles.get("officers") or []) == 2:
                    ready = True
                    break
            page.wait_for_timeout(500)
            resources = page.evaluate("""() => performance.getEntriesByType('resource')
              .filter((e) => e.name.endsWith('.js') || e.name.endsWith('.css'))
              .map((e) => ({ name: e.name.split('/').pop(), start: Math.round(e.startTime * 10) / 10,
                             end: Math.round(e.responseEnd * 10) / 10 }))""")
            out["roles_ready"] = ready
            out["js_resources_in_start_order"] = [r for r in resources if r["name"].endswith(".js")]
            out["inert_js_fetches"] = sum(1 for r in resources if r["name"] == "inert.js")

            def inert_state(layer_id):
                return page.evaluate("""(id) => {
                  const layer = document.getElementById(id);
                  const list = [...layer.parentElement.children].filter((el) => el !== layer)
                    .map((el) => ({ id: el.id || el.tagName, inert: el.inert }));
                  return { layer: id, count: list.length, allInert: list.length > 0 && list.every((x) => x.inert),
                           inertCount: list.filter((x) => x.inert).length,
                           active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
                           sheetOpen: layer.classList.contains('is-open'),
                           layerHidden: layer.hidden !== undefined ? layer.hidden : null };
                }""", layer_id)

            # Council sheet: open, check inert + focus, Escape, check cleared + focus back.
            page.evaluate("() => { const b = document.getElementById('council-btn'); b.focus(); b.click(); }")
            deadline = time.time() + 6
            rect = None
            tries = 0
            while time.time() < deadline:
                tries += 1
                rect = page.evaluate("""() => { const r = document.getElementById('council-sheet').getBoundingClientRect();
                  return { left: r.left, right: r.right, width: r.width, innerWidth: window.innerWidth }; }""")
                if rect["left"] >= -1 and rect["right"] <= rect["innerWidth"] + 1 and rect["width"] > 100:
                    break
                page.wait_for_timeout(60)
            council_open = inert_state("council-sheet")
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            council_closed = inert_state("council-sheet")
            out["council"] = {"rect": rect, "tries": tries, "open": council_open, "closed": council_closed}

            # Avatar modal: open, check inert + focus, close via its close button, check cleared + focus back.
            page.evaluate("() => { const b = document.getElementById('avatar-open-btn'); b.focus(); b.click(); }")
            page.wait_for_timeout(200)
            modal_open = inert_state("avatar-modal")
            modal_open["focusables"] = page.evaluate("""() => {
              const layer = document.getElementById('avatar-modal');
              return [...layer.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
                .filter((el) => !el.disabled && el.getClientRects().length > 0).length;
            }""")
            page.evaluate("() => document.getElementById('avatar-close-btn').click()")
            page.wait_for_timeout(150)
            modal_closed = inert_state("avatar-modal")
            out["avatar_modal"] = {"open": modal_open, "closed": modal_closed}

            out["page_errors"] = errors
            browser.close()
    finally:
        httpd.shutdown()
    return out


if __name__ == "__main__":
    data = run()
    (AUDIT / "probe-load-order.json").write_text(json.dumps(data, indent=1), encoding="utf-8")
    print(json.dumps(data, indent=1))
