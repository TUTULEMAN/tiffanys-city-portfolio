"""Focus restore on direct avatar Cancel/Save and connect->creator Close (fix tree)."""
import functools, http.server, json, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1]).resolve()
out_path = sys.argv[2]


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


httpd = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(root)))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{httpd.server_address[1]}/index.html"
res = []


def active(page):
    return page.evaluate("() => document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'NONE'")


def click(page, sel):
    page.evaluate("(s) => { const el = document.querySelector(s); el.focus(); el.click(); }", sel)
    page.wait_for_timeout(120)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    page.set_default_timeout(15000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.abort())
    page.goto(url, wait_until="load")
    page.wait_for_timeout(300)

    # direct avatar Cancel
    click(page, "#avatar-open-btn")
    click(page, "#avatar-cancel-btn")
    res.append({"name": "direct avatar Cancel restores focus to #avatar-open-btn", "active": active(page), "ok": active(page) == "avatar-open-btn"})

    # direct avatar Save
    click(page, "#avatar-open-btn")
    page.evaluate("() => { const n = document.getElementById('av-name'); n.value = 'Marina'; n.dispatchEvent(new Event('input', {bubbles:true})); }")
    click(page, "#avatar-save-btn")
    page.wait_for_timeout(150)
    res.append({"name": "direct avatar Save restores focus to #avatar-open-btn (now named Marina)",
                "active": active(page), "topbar": page.evaluate("document.getElementById('avatar-open-btn').textContent"),
                "ok": active(page) == "avatar-open-btn" and page.evaluate("document.getElementById('avatar-open-btn').textContent") == "Marina"})

    # direct edit Save
    click(page, "#avatar-open-btn")
    page.evaluate("() => { const n = document.getElementById('av-name'); n.value = 'Marina B'; n.dispatchEvent(new Event('input', {bubbles:true})); }")
    click(page, "#avatar-save-btn")
    page.wait_for_timeout(150)
    res.append({"name": "edit existing Save restores focus to #avatar-open-btn",
                "active": active(page), "topbar": page.evaluate("document.getElementById('avatar-open-btn').textContent"),
                "ok": active(page) == "avatar-open-btn" and page.evaluate("document.getElementById('avatar-open-btn').textContent") == "Marina B"})

    # connect -> creator -> Close (X)
    click(page, "#agent-connect-btn")
    page.evaluate("() => { const c = document.getElementById('connect-understand'); c.checked = true; c.dispatchEvent(new Event('change', {bubbles:true})); }")
    click(page, "#connect-continue-btn")
    click(page, '[data-provider="github"]')
    page.evaluate("() => { const n = document.getElementById('connect-name'); n.value = 'Pico'; n.dispatchEvent(new Event('input', {bubbles:true})); }")
    click(page, "#connect-next-btn")
    page.wait_for_timeout(150)
    opened = page.evaluate("!document.getElementById('avatar-modal').hidden")
    click(page, "#avatar-close-btn")
    res.append({"name": "connect->creator Close button restores focus to #agent-connect-btn",
                "creatorOpened": opened, "active": active(page), "ok": opened and active(page) == "agent-connect-btn"})

    # connect -> creator -> Escape
    click(page, "#agent-connect-btn")
    page.evaluate("() => { const c = document.getElementById('connect-understand'); c.checked = true; c.dispatchEvent(new Event('change', {bubbles:true})); }")
    click(page, "#connect-continue-btn")
    click(page, '[data-provider="google"]')
    page.evaluate("() => { const n = document.getElementById('connect-name'); n.value = 'Pico2'; n.dispatchEvent(new Event('input', {bubbles:true})); }")
    click(page, "#connect-next-btn")
    page.wait_for_timeout(150)
    opened = page.evaluate("!document.getElementById('avatar-modal').hidden")
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    res.append({"name": "connect->creator Escape restores focus to #agent-connect-btn",
                "creatorOpened": opened, "active": active(page), "ok": opened and active(page) == "agent-connect-btn"})

    ctx.close()
    b.close()
httpd.shutdown()
Path(out_path).write_text(json.dumps(res, indent=1), encoding="utf-8")
for r in res:
    print(("PASS " if r["ok"] else "FAIL ") + r["name"] + " :: " + json.dumps(r))
