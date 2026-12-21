#!/usr/bin/env python
"""Fast smoke test: load pelican.html headless, seek key times, screenshot, report console errors/stats."""
import json, pathlib, threading, time, http.server, socketserver, sys
from playwright.sync_api import sync_playwright

RUN = pathlib.Path(__file__).resolve().parent
OUT = RUN / (sys.argv[1] if len(sys.argv) > 1 else "smoke")
TIMES = [float(x) for x in (sys.argv[2].split(",") if len(sys.argv) > 2 else ["0", "8", "14", "30", "36"])]

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        p = self.path.split("?")[0]
        if p == "/pelican.html": fp = RUN / "pelican.html"
        elif p.endswith(".js"): fp = RUN / "three-0.160.0.min.js"
        else: self.send_response(404); self.end_headers(); return
        if not fp.exists(): self.send_response(404); self.end_headers(); return
        b = fp.read_bytes(); self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8" if p.endswith(".html") else "application/javascript")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass

def main():
    OUT.mkdir(exist_ok=True)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), Handler); port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    errs, pageerrs = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=["--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=d3d11"])
        ctx = browser.new_context(viewport={"width":1280,"height":720}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("console", lambda m: errs.append(m.text[:400]) if m.type == "error" else None)
        page.on("pageerror", lambda e: pageerrs.append(str(e)[:600]))
        t0 = time.time()
        try: page.goto(f"http://127.0.0.1:{port}/pelican.html", wait_until="load", timeout=60000)
        except Exception as e: pageerrs.append("goto: " + str(e)[:300])
        try:
            page.wait_for_function("() => window.__ready === true", timeout=30000)
        except Exception as e: pageerrs.append("ready: " + str(e)[:300])
        load_s = round(time.time() - t0, 2)
        for t in TIMES:
            try:
                page.evaluate("(t) => window.__seek ? window.__seek(t) : null", t)
                page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))")
                page.screenshot(path=str(OUT / f"t{t:g}.png"), timeout=15000)
            except Exception as e: pageerrs.append(f"shot {t}: " + str(e)[:200])
        stats = None
        try: stats = page.evaluate("() => window.__stats ? window.__stats() : null")
        except Exception as e: pageerrs.append("stats: " + str(e)[:200])
        browser.close()
    httpd.shutdown()
    print(json.dumps({"load_s": load_s, "stats": stats, "console_errors": errs[:5], "pageerrors": pageerrs[:5]})[:1500])

if __name__ == "__main__":
    main()
