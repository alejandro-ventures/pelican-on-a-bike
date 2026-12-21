#!/usr/bin/env python
"""Verify improved pelican scene locally: serve dir on loopback, headless Chrome GPU, screenshots, video, metrics."""
import json, pathlib, threading, time, http.server, socketserver, subprocess, shutil, os, sys, base64
from playwright.sync_api import sync_playwright
import numpy as np
from PIL import Image, ImageDraw

RUN = pathlib.Path(__file__).resolve().parent
TIMES = [0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,33,36,39,42,45,47.8,48,50]
SHOTS = RUN / "shots"
VIDEO_DIR = RUN / "video_raw"
OUT = RUN / (sys.argv[1] if len(sys.argv) > 1 else "run1")

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        p = self.path.split("?")[0]
        if p == "/pelican.html": fp = RUN / "pelican.html"
        elif p == "/three-0.160.0.min.js": fp = RUN / "three-0.160.0.min.js"
        else: self.send_response(404); self.end_headers(); return
        b = fp.read_bytes(); self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8" if p.endswith(".html") else "application/javascript")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass

def main():
    OUT.mkdir(exist_ok=True)
    if VIDEO_DIR.exists(): shutil.rmtree(VIDEO_DIR)
    VIDEO_DIR.mkdir(exist_ok=True)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), Handler); port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    doc_url = f"http://127.0.0.1:{port}/pelican.html"
    checks = {"doc_url": doc_url, "samples": [], "console_errors": [], "pageerrors": [], "requestfailed": [], "denied_requests": []}
    console_lines = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=["--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=d3d11","--autoplay-policy=no-user-gesture-required"])
        checks["chrome_version"] = browser.version
        ctx = browser.new_context(viewport={"width":1280,"height":720}, device_scale_factor=1, record_video_dir=str(VIDEO_DIR), record_video_size={"width":1280,"height":720})
        page = ctx.new_page(); t_nav = time.monotonic()
        page.on("console", lambda m: (console_lines.append({"t": round(time.monotonic()-t_nav,2), "type": m.type, "text": m.text[:800]}),
                                      checks["console_errors"].append({"t": round(time.monotonic()-t_nav,2), "text": m.text[:800]}) if m.type == "error" else None))
        page.on("pageerror", lambda e: checks["pageerrors"].append({"t": round(time.monotonic()-t_nav,2), "text": str(e)[:800]}))
        page.on("requestfailed", lambda r: checks["requestfailed"].append({"url": r.url[:300], "err": (r.failure or "")[:200]}))
        try: page.goto(doc_url, wait_until="load", timeout=60000)
        except Exception as e: checks["pageerrors"].append({"t": 0, "text": "goto: " + str(e)[:300]})
        try:
            page.wait_for_function("() => !!document.querySelector('canvas')", timeout=20000)
            page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))")
        except Exception as e: checks["pageerrors"].append({"t": 0, "text": "first-frame: " + str(e)[:300]})
        t0 = time.monotonic()
        for target in TIMES:
            wait = target - (time.monotonic() - t0)
            if wait > 0: time.sleep(wait)
            elapsed = round(time.monotonic() - t0, 3)
            fp = OUT / f"t{target:g}.png"
            try: page.screenshot(path=str(fp), timeout=10000)
            except Exception as e: checks["pageerrors"].append({"t": elapsed, "text": "shot: " + str(e)[:200]})
            snap = {"target_s": target, "actual_s": elapsed, "shot": str(fp), "exists": fp.exists()}
            try:
                snap["dom_text"] = page.evaluate("() => (document.body.innerText || '').replace(/\\s+/g,' ').slice(0, 200)")
                snap["fps"] = page.evaluate("() => window.__fps || null")
            except Exception: pass
            checks["samples"].append(snap)
        try:
            checks["probe"] = page.evaluate("""() => {const c=document.querySelector('canvas'); const gl=c&&(c.getContext('webgl2')||c.getContext('webgl'));
              const o={canvases:document.querySelectorAll('canvas').length, size:[c.width,c.height]};
              if(gl){o.gl_version=gl.getParameter(gl.VERSION); const e=gl.getExtension('WEBGL_debug_renderer_info'); o.gl_renderer=e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'n/a'; o.gl_lost=gl.isContextLost();} return o;}""")
        except Exception as e: checks["probe"] = {"error": str(e)[:200]}
        ctx.close(); video_path = page.video.path(); browser.close()
    httpd.shutdown()
    if video_path and os.path.exists(video_path):
        vdest = OUT / "review-video.webm"; shutil.move(video_path, vdest); checks["video_webm"] = str(vdest)
        try:
            subprocess.run(["ffmpeg","-y","-loglevel","error","-ss","1.4","-i",str(vdest),"-c:v","libx264","-pix_fmt","yuv420p",str(OUT/"review-video.mp4")], check=True)
            checks["video_mp4"] = str(OUT/"review-video.mp4")
        except Exception as e: checks["video_error"] = str(e)[:200]
    def stats(fp):
        g = np.asarray(Image.open(fp).convert("L"), dtype=np.float32); h,w = g.shape
        c = g[int(h*0.12):int(h*0.88), int(w*0.08):int(w*0.92)]; return float(c.mean()), float(c.std()), c
    prev=None; diffs=[]
    for s in checks["samples"]:
        fp = pathlib.Path(s["shot"])
        if not fp.exists(): continue
        m, sd, arr = stats(fp); s["luma_mean"]=round(m,2); s["luma_std"]=round(sd,2)
        if prev is not None:
            d=float(np.mean(np.abs(arr-prev))); s["diff_vs_prev"]=round(d,3); diffs.append(d)
        prev=arr
    checks["diffs_summary"]={"min":round(min(diffs),3) if diffs else None,"max":round(max(diffs),3) if diffs else None,"static_pairs":sum(1 for d in diffs if d<0.5)}
    tiles=[(s["target_s"], pathlib.Path(s["shot"])) for s in checks["samples"] if pathlib.Path(s["shot"]).exists()]
    if tiles:
        tw,th=320,180; cols=4; rows=(len(tiles)+cols-1)//cols
        sheet=Image.new("RGB",(cols*tw,rows*th),(16,16,20)); dr=ImageDraw.Draw(sheet)
        for i,(t,fp) in enumerate(tiles):
            im=Image.open(fp).convert("RGB").resize((tw,th)); x,y=(i%cols)*tw,(i//cols)*th; sheet.paste(im,(x,y))
            dr.rectangle([x,y,x+58,y+16],fill=(0,0,0)); dr.text((x+4,y+2),f"t={t:g}s",fill=(255,230,150))
        sheet.save(OUT/"contact-sheet.png"); checks["contact_sheet"]=str(OUT/"contact-sheet.png")
    (OUT/"checks.json").write_text(json.dumps(checks, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT/"console.log").write_text("\n".join(f"[{c['t']}s] {c['type']}: {c['text']}" for c in console_lines), encoding="utf-8")
    summary={"probe":checks.get("probe"),"diffs":checks.get("diffs_summary"),"pageerrors":checks["pageerrors"][:6],"console_errors":checks["console_errors"][:6],
             "samples":[(s["target_s"], s.get("dom_text"), s.get("luma_mean"), s.get("luma_std")) for s in checks["samples"]]}
    print(json.dumps(summary, ensure_ascii=False)[:3000])

if __name__ == "__main__":
    main()
