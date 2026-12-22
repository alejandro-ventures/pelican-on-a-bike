# Pelican on a Bike — The Last Ferry Home

A single-file, real-time Three.js voxel scene: a pelican rides a bicycle around a small island through a full 24-hour light cycle in a 48-second loop. The camera follows a six-setup score (tracking, profile, aerial, golden-hour chase, night village, dawn return) while the HUD clock tracks the light.

Built and improved through a **local-model + agent loop**: a 12-module source tree, a build script, independent QA and review checkpoints, and hash-pinned runs. This repository is the final version (run25) of that work — source, build, verification harness and the build it produces.

## Status

| Build | Bytes | Reviewer verdict | Notes |
|---|---:|---|---|
| run4 baseline | 34,149 | 7/9 criteria (scores 3 & 9 FAIL) | "Minecraft-like" before-state |
| **run7** | 73,305 | **PASS** — 4.3 / 4.1 / 4.6 / 4.2 / 4.2 | published to the original `share/` gallery; 0 errors; 6.1 ms median @720p, 9.6 ms @1080p; loop seam Δ0.06/Δ0.20 luma |
| run12 | 132,011 | Astra PASS 4.6 / 4.5 / 4.5 / 4.5 / 4.5 · Sol changes requested | QA stopped; unpublished |
| **run25** (this repo) | 149,610 | Astra 4.7 / 4.6 / 4.5 / 4.4 / 4.2 · R-final 4.7 / 4.6 / 4.6 / 4.4 / 4.2 | QA-A PASS (0 errors, 6.2 ms median, 109.5 mean fps); **one open MUST** — t10 bank patch x170–230 y375–445 |

Scores are 1–5 reviewer judgments (character / lighting / detail / composition / motion); blockiness = 5 − severity. The run25 open MUST is a smooth bank patch at t10 (sub-box std 7.4 vs target 12; green 2.8% vs 10%). Project page (live builds, scores and the full write-up under **Blog:**): https://demos.alejandrorodriguez.ai/pelican-on-a-bike/2026-dec-ds1214-local.html

## Build

Requirements: Python 3.10+, Node.js (for the `node --check` gate in `build.py`), and a browser for viewing.

```bash
python build.py          # assembles pelican.html from src/ (12 modules, fixed order, one IIFE)
# -> BUILD OK -> pelican.html (149610 bytes, 12 modules)
```

The build is deterministic: rebuilding from `src/` reproduces `pelican.html` byte-for-byte (`sha256 45ACF727763B…`). Open `pelican.html` next to `three-0.160.0.min.js` (pinned Three.js r160) — no server or network is required.

## Verify

```bash
python verify_improved.py runN    # Playwright + Chrome: 24 real-time stills, contact sheet, 50 s video, checks.json
python qa/qa.py qa/runN           # independent seek harness: frame stats, loop seam, bounds, errors
python qa_1080.py                 # 1920x1080 buffer check
python smoke.py smoke 0,8,14,30,36  # fast seek check
```

Requirements: Python 3.10+, Playwright with Chromium/Chrome, `numpy`, `Pillow`, `ffmpeg` for the video. The scripts serve the folder on loopback and drive headless Chrome; WebGL2 (ANGLE D3D11 or similar) is required.

## Layout

```
src/                12 modules: rig, voxlib, head, body, bike, drive, flora, island,
                    lighthouse-mill, village, stage, core (+ template.html, CONTRACT.md)
build.py            assembles src/ -> pelican.html, runs node --check
verify_improved.py  full capture + checks (runN/)
review_sheet.py     hero crops from a run
smoke.py            fast seek screenshots
qa/qa.py            independent QA harness
qa_1080.py          1080p check
three-0.160.0.min.js  pinned Three.js r160 (MIT)
pelican.html        built scene (149,610 bytes, sha256 45ACF727763B…)
```

## Models & method

- **DeepSeek-V4.1-Flash-1214-DERISKED-FP8** — local (4× DGX Spark, Heavy-3): lead + workers + QA in the fork; one-shot test.
- **GPT-6.3 Astra** — planner / visual reviewer; Round 2 lead session.
- **GPT-6.2 Sol** — independent visual reviewer.
- **Muse Glimmer 1.5 30B** — local second opinion (RTX 5090), Round 3.
- Independent roles: QA-A (technical), QA-B (visual blockiness), R1/R2/R-final (reviewers), Astra checkpoints. Every run is hash-pinned.

## Limits

One scene, one rubric; reviewer scores are judgments, not objective benchmarks; the original benchmark prompt is unpublished. Do not read this as "local models beat frontier models" or "one-shot works" — the point is the loop.

## Links

- Project page, live builds and the write-up (Blog): https://demos.alejandrorodriguez.ai/pelican-on-a-bike/2026-dec-ds1214-local.html
- Repository: https://github.com/alejandro-ventures/pelican-on-a-bike

## License

MIT — see `LICENSE`. Three.js r160 is MIT — see `NOTICE`.
