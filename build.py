#!/usr/bin/env python
"""Assemble pelican.html from src/ modules inside the template IIFE. Usage: python build.py [--stubs]"""
import pathlib, sys, subprocess, re, json

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
ORDER = ["rig.js", "voxlib.js", "head.js", "body.js", "bike.js", "drive.js", "flora.js", "island.js", "lighthouse-mill.js", "village.js", "stage.js", "core.js"]
REQUIRED_FUNCS = {
    "head.js": "PV.head", "body.js": "PV.body", "bike.js": "PV.bike", "drive.js": "PV.drive",
    "flora.js": "PV.flora", "island.js": "PV.island", "lighthouse-mill.js": "function villMill",
    "village.js": "PV.village", "stage.js": "PV.stage",
}

def main():
    allow_missing = "--stubs" in sys.argv
    parts, missing, problems = [], [], []
    seen = set()
    for name in ORDER:
        if name in seen: problems.append(f"duplicate module {name}")
        seen.add(name)
        fp = SRC / name
        if not fp.exists():
            alt = ROOT / "stubs" / name
            if allow_missing and name in REQUIRED_FUNCS and alt.exists():
                missing.append(name); fp = alt
            else:
                problems.append(f"missing module {name}"); continue
        txt = fp.read_text(encoding="utf-8")
        if len(txt.strip()) < 20: problems.append(f"empty module {name}"); continue
        if "</script" in txt.lower(): problems.append(f"{name} contains </script>")
        parts.append(f"\n// ===== {name} =====\n" + txt.strip() + "\n")
        if name in REQUIRED_FUNCS and REQUIRED_FUNCS[name] not in txt:
            problems.append(f"{name} does not define {REQUIRED_FUNCS[name]}")
    if problems:
        print("BUILD FAILED:\n  " + "\n  ".join(problems)); sys.exit(1)
    js = "".join(parts)
    tpl = (SRC / "template.html").read_text(encoding="utf-8")
    if "/*__MODULES__*/" not in tpl: print("BUILD FAILED: template placeholder missing"); sys.exit(1)
    html = tpl.replace("/*__MODULES__*/", js)
    # syntax check via node --check on extracted inline script
    tmp = ROOT / "_build_check.js"
    tmp.write_text(js, encoding="utf-8")
    r = subprocess.run(["node", "--check", str(tmp)], capture_output=True, text=True)
    tmp.unlink(missing_ok=True)
    if r.returncode != 0:
        print("BUILD FAILED: node --check\n" + (r.stderr or r.stdout)[:2000]); sys.exit(1)
    out = ROOT / "pelican.html"
    tmp_out = ROOT / "_pelican_tmp.html"
    tmp_out.write_text(html, encoding="utf-8")
    tmp_out.replace(out)
    sizes = {n: (SRC / n).stat().st_size for n in ORDER if (SRC / n).exists()}
    print(f"BUILD OK -> pelican.html ({len(html)} bytes, {len(parts)} modules)" + (f" [stubs missing: {missing}]" if missing else ""))
    print(json.dumps(sizes))

if __name__ == "__main__":
    main()
