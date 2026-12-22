# Pelican on a Bike — The Last Ferry Home

![How the loop works: run4 baseline → run7 → run12 → run25, with what the reviewers measured at each step](docs/media/explain/loop-explainer.png)

![One HTML file: 48 s loop, 24 h light cycle, six camera setups](docs/media/explain/anatomy-strip.png)

One HTML file, a pinned Three.js r160, and a pelican on a bicycle going round a small island for 48 seconds. The clock in the HUD runs through a full 24-hour light cycle and the camera moves through six setups. I built it with a local model and an agent loop: 12 source modules, a build script, independent QA, and a reviewer checkpoint after each round.

I'm Alejandro. Ten+ years in regulated industry, operations, QA and regulatory. I run a local home AI lab. This is one of its experiments.

## How it went

| Build | Bytes | What the reviewers said | Notes |
|---|---:|---|---|
| run4 baseline | 34,149 | 7/9 criteria (scores 3 and 9 FAIL) | my before-state — "Minecraft-like" |
| **run7** | 73,305 | **PASS** — 4.3 / 4.1 / 4.6 / 4.2 / 4.2 | published to the original `share/` gallery; 0 errors; 6.1 ms median @720p, 9.6 ms @1080p; loop seam Δ0.06/Δ0.20 luma |
| run12 | 132,011 | Astra PASS 4.6 / 4.5 / 4.5 / 4.5 / 4.5 · Sol changes requested | QA stopped; unpublished |
| **run25** (this repo) | 149,610 | Astra 4.7 / 4.6 / 4.5 / 4.4 / 4.2 · R-final 4.7 / 4.6 / 4.6 / 4.4 / 4.2 | QA-A PASS (0 errors, 6.2 ms median, 109.5 mean fps); **one open MUST** — t10 bank patch x170–230 y375–445 |

A one-shot try from DeepSeek-V4.1-Flash came in at 34,718 bytes, 2/9, 13,348 completion tokens in 288 s: it passed the technical gate, the picture did not. Run25 is where I stopped for now. It has one open MUST and two scores below the reviewers' 4.5 bar — a small bank patch at t10, logged for the next pass, not a blocker.

Scores are 1–5 reviewer judgments (character / lighting / detail / composition / motion). Blockiness = 5 − severity. The run25 open MUST is a smooth bank patch at t10 (sub-box std 7.4 vs target 12; green 2.8% vs 10%). Gates changed during the day, so the numbers are not one rubric: 9 binary criteria for the baseline, ≥4/5 per category for run7, and the Round 3 plan (zero MUST, detail and lighting ≥4.5, world blockiness severity ≤1, day S ≥128, R−B ≥+52). Astra and R-final each flagged three criteria below 4.5 on run25 — as they wrote it.

Project page with the live builds, scores and the full write-up under **Blog:**: https://demos.alejandrorodriguez.ai/pelican-on-a-bike/2026-dec-ds1214-local.html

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

Requirements: Python 3.10+, Playwright with Chromium/Chrome, `numpy`, `Pillow`, `ffmpeg` for the video. The scripts serve the folder on loopback and drive headless Chrome; WebGL2 (ANGLE D3D11 or similar) is required. QA samples 0, 8, 14, 18, 23, 30, 36, 42, 47.8, 48 and 50 s; `verify_improved.py` samples 24 timestamps.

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
docs/               project page (GitHub Pages source) + media
```

## Models & method

- **DeepSeek-V4.1-Flash-1214-DERISKED-FP8** — local (4× DGX Spark, Heavy-3): lead + workers + QA in the fork; one-shot test.
- **GPT-6.3 Astra** — planner / visual reviewer; Round 2 lead session.
- **GPT-6.2 Sol** — independent visual reviewer.
- **Muse Glimmer 1.5 30B** — local second opinion (RTX 5090), Round 3.
- Independent roles: QA-A (technical), QA-B (visual blockiness), R1/R2/R-final (reviewers), Astra checkpoints. Every run is hash-pinned.

Round 1 (runs 1–7) split the scene into modules and moved the hero parts to fine voxel cells; run7 passed. Round 2 (runs 8–12) went for a smoother micro-voxel look; run12 got an Astra PASS and Sol changes requested, QA stopped, unpublished. Round 3 (runs 15–25) ran four module workers and one lead on local DeepSeek with cloud review checkpoints and a local Glimmer check. The human gate was explicit: I looked at the stills and paused the loop until I gave a verdict.

## Limits

One scene. Reviewer scores are judgments, not objective benchmarks, and the gates changed between rounds. The exact prompts used in the original 3D pelican tests are not public, so numbers are not comparable across testers. This is not "local models beat frontier models" and not "one-shot works" — the point is the loop.

## Links

- Project page, live builds and the write-up (Blog): https://demos.alejandrorodriguez.ai/pelican-on-a-bike/2026-dec-ds1214-local.html
- Repository: https://github.com/alejandro-ventures/pelican-on-a-bike

## License

MIT — see `LICENSE`. Three.js r160 is MIT — see `NOTICE`.
