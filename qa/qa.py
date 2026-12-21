#!/usr/bin/env python
"""Independent Playwright QA harness for pelican.html.

Usage: python qa/qa.py <outdir> [--video]
Serves the project dir on loopback, loads pelican.html at 1280x720 DPR 1,
captures stills at fixed key times (deterministic via window.__seek when
present, otherwise real-time), contact sheet, hero crops, frame-time stats
and qa-report.json. Prints a one-line JSON summary (<=1200 chars).
"""
import functools, http.server, json, pathlib, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
import numpy as np
from PIL import Image, ImageDraw

QA_DIR = pathlib.Path(__file__).resolve().parent
ROOT = QA_DIR.parent
TIMES = [0, 8, 14, 18, 23, 30, 36, 42, 47.8, 48, 50]
HERO_TIMES = [0, 8]
W, H = 1280, 720
FRAME_SAMPLE_S = 5.0
CHROME_ARGS = [
    "--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle",
    "--use-angle=d3d11", "--autoplay-policy=no-user-gesture-required",
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def log_message(self, *a):
        pass


def serve(root: pathlib.Path):
    handler = functools.partial(QuietHandler, directory=str(root))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


def luma_stats(fp: pathlib.Path):
    g = np.asarray(Image.open(fp).convert("L"), dtype=np.float32)
    h, w = g.shape
    c = g[int(h * 0.12):int(h * 0.88), int(w * 0.08):int(w * 0.92)]
    return float(c.mean()), float(c.std()), c


def two_raf(page):
    page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))")


def sample_frame_times(page, seconds=FRAME_SAMPLE_S):
    deltas = page.evaluate(
        """(ms) => new Promise(res => {
            const d = []; let last = performance.now(); const start = last;
            function tick(now){ d.push(now - last); last = now;
              if (now - start < ms) requestAnimationFrame(tick); else res(d); }
            requestAnimationFrame(tick);
        })""",
        int(seconds * 1000),
    )
    if not deltas:
        return {"n": 0}
    a = np.asarray(deltas, dtype=np.float64)
    return {
        "n": int(a.size),
        "median_ms": round(float(np.median(a)), 2),
        "p95_ms": round(float(np.percentile(a, 95)), 2),
        "max_ms": round(float(a.max()), 2),
        "stalls_gt_33ms": int((a > 33.4).sum()),
        "mean_fps": round(1000.0 / float(a.mean()), 1) if a.mean() > 0 else None,
    }


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = {a for a in sys.argv[1:] if a.startswith("--")}
    out = pathlib.Path(args[0]) if args else (QA_DIR / "out")
    if not out.is_absolute():
        out = (pathlib.Path.cwd() / out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    video = "--video" in flags

    httpd, port = serve(ROOT)
    doc_url = f"http://127.0.0.1:{port}/pelican.html"
    rep = {
        "doc_url": doc_url, "viewport": [W, H], "dpr": 1, "times": TIMES,
        "mode": None, "console_errors": [], "pageerrors": [],
        "requestfailed": [], "http_errors": [], "samples": [],
    }
    t_nav = time.monotonic()
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=CHROME_ARGS)
        rep["chrome_version"] = browser.version
        ctx_kwargs = dict(viewport={"width": W, "height": H}, device_scale_factor=1)
        if video:
            vdir = out / "video_raw"
            vdir.mkdir(exist_ok=True)
            ctx_kwargs.update(record_video_dir=str(vdir), record_video_size={"width": W, "height": H})
        ctx = browser.new_context(**ctx_kwargs)
        page = ctx.new_page()

        def on_console(m):
            if m.type == "error":
                rep["console_errors"].append({"t": round(time.monotonic() - t_nav, 2), "text": m.text[:600]})

        def on_pageerror(e):
            rep["pageerrors"].append({"t": round(time.monotonic() - t_nav, 2), "text": str(e)[:600]})

        def on_reqfailed(r):
            rep["requestfailed"].append({"url": r.url[:300], "err": (r.failure or "")[:200]})

        def on_response(r):
            if r.status >= 400:
                rep["http_errors"].append({"url": r.url[:300], "status": r.status})

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("requestfailed", on_reqfailed)
        page.on("response", on_response)

        try:
            page.goto(doc_url, wait_until="load", timeout=60000)
        except Exception as e:
            rep["pageerrors"].append({"t": 0, "text": "goto: " + str(e)[:300]})
        try:
            page.wait_for_function("() => !!document.querySelector('canvas')", timeout=20000)
            two_raf(page)
        except Exception as e:
            rep["pageerrors"].append({"t": 0, "text": "first-frame: " + str(e)[:300]})

        try:
            rep["probe"] = page.evaluate(
                """() => {const c=document.querySelector('canvas'); const gl=c&&(c.getContext('webgl2')||c.getContext('webgl'));
                const o={canvases:document.querySelectorAll('canvas').length, size:[c.width,c.height]};
                if(gl){o.gl_version=gl.getParameter(gl.VERSION); const e=gl.getExtension('WEBGL_debug_renderer_info');
                  o.gl_renderer=e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'n/a'; o.gl_lost=gl.isContextLost();}
                return o;}"""
            )
        except Exception as e:
            rep["probe"] = {"error": str(e)[:200]}

        try:
            hooks = page.evaluate(
                """() => ({seek: typeof window.__seek === 'function', stats: typeof window.__stats !== 'undefined',
                           fps: typeof window.__fps !== 'undefined', hero: typeof window.__hero !== 'undefined'})"""
            )
        except Exception:
            hooks = {"seek": False, "stats": False, "fps": False, "hero": False}
        rep["hooks"] = hooks
        use_seek = bool(hooks.get("seek")) and "--no-seek" not in flags
        rep["mode"] = "seek" if use_seek else "realtime"

        def read_dom():
            try:
                return page.evaluate(
                    """() => ({clock:(document.getElementById('clock')||{}).textContent||null,
                               phase:(document.getElementById('phase')||{}).textContent||null})"""
                )
            except Exception:
                return {}

        t0 = time.monotonic()
        for target in TIMES:
            info = {}
            if rep["mode"] == "seek":
                try:
                    info = page.evaluate(
                        "(t) => { const r = window.__seek(t); try { return (r && typeof r === 'object') ? JSON.parse(JSON.stringify(r)) : r; } catch(e) { return null; } }",
                        target,
                    )
                    two_raf(page)
                except Exception as e:
                    rep["pageerrors"].append({"t": round(time.monotonic() - t_nav, 2), "text": f"seek({target}): " + str(e)[:200]})
                elapsed = target
            else:
                wait = target - (time.monotonic() - t0)
                if wait > 0:
                    time.sleep(wait)
                elapsed = round(time.monotonic() - t0, 3)
            fp = out / f"t{target:g}.png"
            try:
                page.screenshot(path=str(fp), timeout=15000)
            except Exception as e:
                rep["pageerrors"].append({"t": elapsed, "text": "shot: " + str(e)[:200]})
            snap = {"target_s": target, "actual_s": elapsed, "shot": str(fp), "exists": fp.exists()}
            snap.update(read_dom())
            if info not in (None, True, False):
                snap["seek_info"] = info if isinstance(info, (int, float, str)) else str(info)[:300]
            rep["samples"].append(snap)

        # Optional renderer/stats hook
        if hooks.get("stats"):
            try:
                rep["stats"] = page.evaluate(
                    "() => { const s = typeof window.__stats === 'function' ? window.__stats() : window.__stats;"
                    " try { return JSON.parse(JSON.stringify(s)); } catch(e) { return String(s).slice(0, 400); } }"
                )
            except Exception as e:
                rep["stats"] = {"error": str(e)[:200]}
        if hooks.get("fps"):
            try:
                rep["fps_hook"] = page.evaluate("() => window.__fps")
            except Exception:
                pass

        # Frame-time sampling (~5 s real-time rAF). After seeks the scene may be
        # paused in manual mode; resume real playback first when a hook exists.
        resumed = None
        if use_seek:
            try:
                resumed = page.evaluate(
                    "() => { if (typeof window.__resume === 'function') { window.__resume(); return true; } return false; }"
                )
                if resumed:
                    two_raf(page)
            except Exception:
                resumed = False
        try:
            rep["frame_times"] = sample_frame_times(page)
            if resumed is not None:
                rep["frame_times"]["resumed_via_hook"] = resumed
        except Exception as e:
            rep["frame_times"] = {"error": str(e)[:200]}

        ctx.close()
        video_path = None
        if video:
            try:
                video_path = page.video.path()
            except Exception:
                video_path = None
        browser.close()
    httpd.shutdown()

    if video and video_path and pathlib.Path(video_path).exists():
        vdest = out / "review-video.webm"
        try:
            if vdest.exists():
                vdest.unlink()
            pathlib.Path(video_path).replace(vdest)
            rep["video_webm"] = str(vdest)
        except Exception as e:
            rep["video_error"] = str(e)[:200]

    # Luma stats, diffs, thumbs
    thumbs_dir = out / "thumbs"
    thumbs_dir.mkdir(exist_ok=True)
    prev = None
    diffs = []
    for s in rep["samples"]:
        fp = pathlib.Path(s["shot"])
        if not fp.exists():
            continue
        m, sd, arr = luma_stats(fp)
        s["luma_mean"] = round(m, 2)
        s["luma_std"] = round(sd, 2)
        if prev is not None:
            d = float(np.mean(np.abs(arr - prev)))
            s["diff_vs_prev"] = round(d, 3)
            diffs.append(d)
        prev = arr
        im = Image.open(fp).convert("RGB")
        im.resize((320, 180), Image.LANCZOS).save(thumbs_dir / f"t{s['target_s']:g}.png")

    # Hero crops at t0/t8
    rep["hero_crops"] = {}
    for ht in HERO_TIMES:
        src = out / f"t{ht:g}.png"
        if not src.exists():
            continue
        im = Image.open(src).convert("RGB")
        box = (W // 2 - 320, H // 2 - 280, W // 2 + 320, H // 2 + 280)
        dst = out / f"hero-t{ht:g}.png"
        im.crop(box).save(dst)
        rep["hero_crops"][f"t{ht:g}"] = {"path": str(dst), "box": list(box)}

    rep["diffs_summary"] = {
        "min": round(min(diffs), 3) if diffs else None,
        "max": round(max(diffs), 3) if diffs else None,
        "static_pairs": sum(1 for d in diffs if d < 0.5),
    }

    # Contact sheet
    tiles = [(s["target_s"], pathlib.Path(s["shot"])) for s in rep["samples"] if pathlib.Path(s["shot"]).exists()]
    if tiles:
        tw, th, cols = 320, 180, 4
        rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * tw, rows * th), (16, 16, 20))
        dr = ImageDraw.Draw(sheet)
        for i, (t, fp) in enumerate(tiles):
            im = Image.open(fp).convert("RGB").resize((tw, th), Image.LANCZOS)
            x, y = (i % cols) * tw, (i // cols) * th
            sheet.paste(im, (x, y))
            dr.rectangle([x, y, x + 62, y + 16], fill=(0, 0, 0))
            dr.text((x + 4, y + 2), f"t={t:g}s", fill=(255, 230, 150))
        sheet.save(out / "contact-sheet.png")
        rep["contact_sheet"] = str(out / "contact-sheet.png")

    (out / "qa-report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding="utf-8")

    ft = rep.get("frame_times", {})
    summary = {
        "mode": rep["mode"],
        "hooks": hooks,
        "gl": (rep.get("probe") or {}).get("gl_renderer"),
        "buf": (rep.get("probe") or {}).get("size"),
        "shots": len(tiles),
        "console_errors": len(rep["console_errors"]),
        "pageerrors": len(rep["pageerrors"]),
        "reqfailed": len(rep["requestfailed"]),
        "http_errors": len(rep["http_errors"]),
        "diffs": rep["diffs_summary"],
        "frame_ms": {k: ft.get(k) for k in ("median_ms", "p95_ms", "max_ms", "stalls_gt_33ms") if k in ft},
        "stats": "stats" in rep,
        "out": str(out),
        "report": str(out / "qa-report.json"),
    }
    line = json.dumps(summary, ensure_ascii=False)
    if len(line) > 1200:
        line = line[:1197] + "..."
    print(line)


if __name__ == "__main__":
    main()
