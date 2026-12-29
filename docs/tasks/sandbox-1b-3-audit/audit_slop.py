"""Slop counts for rule v126: god files, unused exports, duplication, design slop list."""
import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
AUDIT = Path(__file__).resolve().parent


def tracked():
    out = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True)
    return [l for l in out.splitlines() if l.strip()]


def read(p):
    return (ROOT / p).read_text(encoding="utf-8", errors="replace")


files = tracked()
src_ext = (".js", ".mjs", ".css", ".html", ".py")
exclude = ("vendor/", "docs/")
counts = {}
for f in files:
    if f.startswith(exclude) or not f.endswith(src_ext):
        continue
    counts[f] = sum(1 for _ in open(ROOT / f, encoding="utf-8", errors="replace"))
god = {k: v for k, v in counts.items() if v > 1000}
# Track whether the file was changed by this pass (748ae06..fa34246).
changed = set(subprocess.check_output(["git", "diff", "--name-only", "3bc8482", "4b6b48f"], cwd=ROOT, text=True).split())

# --- Unused exports in the changed modules ---
export_report = {}
for mod in ("js/roles.js", "js/roles-ui.js", "js/inert.js"):
    src = read(mod)
    names = []
    for m in re.finditer(r"export\s+(?:const|function|let|class)\s+([A-Za-z_$][\w$]*)", src):
        names.append(m.group(1))
    for m in re.finditer(r"export\s*\{([^}]+)\}", src):
        names += [x.strip().split(" as ")[-1].strip() for x in m.group(1).split(",") if x.strip()]
    # search usage everywhere except docs/ and the definition line
    all_src = "\n".join(read(f) for f in files if not f.startswith(exclude) and f.endswith(src_ext))
    entries = {}
    for n in names:
        occ = len(re.findall(r"\b" + re.escape(n) + r"\b", all_src))
        prod_src = "\n".join(read(f) for f in files if not f.startswith(exclude) and f.endswith(src_ext)
                              and not f.startswith("tests/") and f != mod)
        in_prod = bool(re.search(r"\b" + re.escape(n) + r"\b", prod_src))
        test_src = "\n".join(read(f) for f in files if f.startswith("tests/") and f.endswith(src_ext))
        in_test = bool(re.search(r"\b" + re.escape(n) + r"\b", test_src))
        entries[n] = {"occurrences": occ, "usedInProdOutsideModule": in_prod, "usedInTests": in_test}
    export_report[mod] = entries

# CityLife methods exported on window.
city = read("js/city-life.js")
methods = re.findall(r"^\s{4}([A-Za-z_$][\w$]*),\s*$", city, re.M)
prod_src = "\n".join(read(f) for f in files if not f.startswith(exclude) and f.endswith(src_ext)
                      and not f.startswith("tests/") and f != "js/city-life.js")
test_src = "\n".join(read(f) for f in files if f.startswith("tests/") and f.endswith(src_ext))
export_report["window.CityLife"] = {
    m: {"usedInProdOutsideModule": bool(re.search(r"CityLife\." + m + r"\b", prod_src)),
        "usedInTests": bool(re.search(r"CityLife\." + m + r"\b", test_src))}
    for m in methods
}

# --- Duplication: identical normalized 8-line windows in shipped JS/app ---
shipped = [f for f in files if (f == "app.js" or (f.startswith("js/") and f.endswith(".js"))) and not f.startswith(exclude)]
win = 8
index = defaultdict(list)
norm_lines = {}
for f in shipped:
    lines = [re.sub(r"\s+", " ", l.strip()) for l in read(f).splitlines()]
    lines = [l for l in lines if l and not l.startswith("//") and not l.startswith("/*") and not l.startswith("*")]
    norm_lines[f] = lines
    for i in range(len(lines) - win + 1):
        block = "\n".join(lines[i:i + win])
        index[block].append((f, i + 1))
dups = [(b, locs) for b, locs in index.items() if len(locs) > 1]
dup_files = sorted({l[0] for _, locs in dups for l in locs})
# Duplication in tests (word scans, role ids...)
test_files = [f for f in files if f.startswith("tests/") and f.endswith((".mjs", ".py"))]
tindex = defaultdict(list)
for f in test_files:
    lines = [re.sub(r"\s+", " ", l.strip()) for l in read(f).splitlines()]
    lines = [l for l in lines if l and not l.startswith("#") and not l.startswith("//")]
    for i in range(len(lines) - win + 1):
        tindex["\n".join(lines[i:i + win])].append((f, i + 1))
tdups = [(b, locs) for b, locs in tindex.items() if len(locs) > 1]

# --- Design slop list (DESLOP_GUIDE section 4) applied to lines this pass added ---
diff = subprocess.check_output(["git", "diff", "3bc8482", "4b6b48f", "--", "js/", "styles.css", "index.html", "app.js"], cwd=ROOT, text=True)
added = [l[1:] for l in diff.splitlines() if l.startswith("+") and not l.startswith("+++")]
added_text = "\n".join(added)
slop_patterns = {
    "cursive_hand_font": r"Caveat|font-hand",
    "polaroid_tilt": r"rotate\(-?1\.[0-9]?deg\)",
    "bright_saturated_neon_green_grass": r"#6f8e56|0x8ea874|#679150|0x679150",
    "tropical_cyan_water": r"0x2d7b99|0x4b9db5|#559eb5|#69b0bf",
    "daytime_emissive_glow": r"emissiveIntensity|text-shadow:.*rgb",
    "placeholder_url": r"archdaily\.com|dezeen\.com",
    "cliche_copy": r"biophilic|crystalline tower|breathable|zenithal|glow in sea light|sweeping ocean",
    "new_blur_shadow": r"backdrop-filter|blur\(|box-shadow:\s*0\s",
    "gradient_bg": r"linear-gradient|radial-gradient",
    "new_animation": r"@keyframes|animation:",
}
slop_hits = {k: re.findall(p, added_text) for k, p in slop_patterns.items()}
# New colour literals added this pass (for the palette check).
new_hexes = sorted(set(re.findall(r"#[0-9a-fA-F]{6}\b", added_text)))
new_rgb = sorted(set(re.findall(r"0x[0-9a-fA-F]{6}\b", added_text)))
# Word "governance" in product (non-test, non-doc) files.
gov_hits = {}
for f in files:
    if f.startswith(exclude) or not f.endswith(src_ext):
        continue
    hits = re.findall(r"governance", read(f), re.I)
    if hits:
        gov_hits[f] = len(hits)

out = {
    "godFilesOver1000": {"count": len(god), "files": dict(sorted(god.items(), key=lambda kv: -kv[1])),
                         "changedByThisPass": sorted(k for k in god if k in changed)},
    "unusedExports": export_report,
    "duplication": {
        "shippedJs": {"duplicateWindows": len(dups), "filesInvolved": dup_files,
                      "samples": [{"lines": b.splitlines()[:2], "at": locs} for b, locs in dups[:10]]},
        "tests": {"duplicateWindows": len(tdups),
                  "samples": [{"head": b.splitlines()[0], "at": locs} for b, locs in tdups[:10]]},
    },
    "designSlopAddedLines": {"addedLineCount": len(added), "hits": {k: len(v) for k, v in slop_hits.items()},
                             "hitSamples": {k: v[:4] for k, v in slop_hits.items() if v},
                             "newHexColors": new_hexes, "new0xColors": new_rgb},
    "governanceInProduct": gov_hits,
}
print(json.dumps(out, indent=1))
(AUDIT / "slop-counts-reaudit.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
