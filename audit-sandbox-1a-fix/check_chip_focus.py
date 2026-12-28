"""Small check: where does focus go after a chip click? (fix tree only)"""
import functools, http.server, json, socketserver, threading, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

STORAGE_KEY = "tiffanys-city.avatars.v1"
root = Path(sys.argv[1]).resolve()


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


httpd = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(root)))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{httpd.server_address[1]}/index.html"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    page.set_default_timeout(15000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.abort())
    page.goto(url, wait_until="load")
    page.wait_for_timeout(300)
    # create two avatars through the real UI (programmatic focus+click to avoid slow mouse)
    for i, name in enumerate(["Marina", "Pico"]):
        page.evaluate("""(i) => {
          const b = document.getElementById(i === 0 ? 'avatar-open-btn' : 'avatar-new-btn');
          b.focus(); b.click();
        }""", i)
        page.wait_for_timeout(100)
        page.evaluate("""(name) => {
          const n = document.getElementById('av-name');
          n.value = name; n.dispatchEvent(new Event('input', {bubbles:true}));
        }""", name)
        page.evaluate("""() => { const sb = document.getElementById('avatar-save-btn'); sb.focus(); sb.click(); }""")
        page.wait_for_timeout(150)
    # open edit panel and click Marina chip with focus
    page.evaluate("""() => {
      const b = document.getElementById('avatar-open-btn'); b.focus(); b.click();
    }""")
    page.wait_for_timeout(150)
    out = page.evaluate("""() => {
      const chip = [...document.querySelectorAll('.avatar-chip')].find((c) => c.textContent === 'Marina');
      const before = chip.id || chip.tagName;
      chip.focus();
      const focusedBefore = document.activeElement === chip;
      chip.click();
      const after = document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'NONE';
      const inside = document.getElementById('avatar-modal').contains(document.activeElement);
      return { focusedBefore, after, inside, topbar: document.getElementById('avatar-open-btn').textContent };
    }""")
    print(json.dumps(out))
    ctx.close()
    b.close()
httpd.shutdown()
