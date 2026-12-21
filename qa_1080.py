#!/usr/bin/env python
"""1080p check: hardware WebGL2 buffer size, t8 still, real-time frame time stats."""
import json, pathlib, threading, time, http.server, socketserver, sys
from playwright.sync_api import sync_playwright
RUN = pathlib.Path(__file__).resolve().parent; OUT = RUN / "qa1080"; OUT.mkdir(exist_ok=True)
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        p = self.path.split("?")[0]
        if p == "/favicon.ico": self.send_response(204); self.end_headers(); return
        fp = RUN / ("pelican.html" if p == "/pelican.html" else "three-0.160.0.min.js" if p.endswith(".js") else "")
        if not fp or not fp.exists(): self.send_response(404); self.end_headers(); return
        b = fp.read_bytes(); self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8" if p.endswith(".html") else "application/javascript"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
def main():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), H); port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    errs, perrs = [], []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True, args=["--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=d3d11"])
        ctx = b.new_context(viewport={"width":1920,"height":1080}, device_scale_factor=1); page = ctx.new_page()
        page.on("console", lambda m: errs.append(m.text[:300]) if m.type == "error" else None)
        page.on("pageerror", lambda e: perrs.append(str(e)[:400]))
        page.goto(f"http://127.0.0.1:{port}/pelican.html", wait_until="load", timeout=60000)
        page.wait_for_function("() => window.__ready === true", timeout=30000)
        page.evaluate("() => window.__seek(8)"); page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))")
        page.screenshot(path=str(OUT / "t8.png"))
        page.evaluate("() => window.__resume()")
        ms = page.evaluate("""() => new Promise(res => { const a=[]; let last=performance.now(); function f(){ const n=performance.now(); a.push(n-last); last=n; if(a.length<300) requestAnimationFrame(f); else { a.sort((x,y)=>x-y); res({median:a[150], p95:a[285], max:a[299], fps:Math.round(1000/a[150])}); } } requestAnimationFrame(f); })""")
        probe = page.evaluate("() => { const c=document.querySelector('canvas'); const gl=c.getContext('webgl2'); return {size:[c.width,c.height], stats: window.__stats ? window.__stats() : null, gl: gl ? gl.getParameter(gl.VERSION) : null}; }")
        b.close()
    httpd.shutdown()
    print(json.dumps({"probe": probe, "frame_ms": ms, "console_errors": errs[:3], "pageerrors": perrs[:3]}))
if __name__ == "__main__": main()
