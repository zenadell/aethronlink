# Builds src/lib/posters/metrics.json: per-font advance widths (in em) so the poster
# renderer can auto-shrink text before Satori draws it. Re-run after adding fonts:
#   python3 -I scripts/poster-font-metrics.py
import json, os, re, sys
from fontTools.ttLib import TTFont

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "lib", "posters")
fonts_dir = os.path.join(root, "fonts")
EXTRA = [0x20A6, 0x20AC, 0x2019, 0x2018, 0x201C, 0x201D, 0x2013, 0x2014, 0x2022, 0x2026, 0x00A3]
out = {}
for f in sorted(os.listdir(fonts_dir)):
    m = re.match(r"(.+)-latin(-ext)?-(\d+)-(normal|italic)\.woff$", f)
    if not m: continue
    key = f"{m.group(1)}-{m.group(3)}-{m.group(4)}"
    t = TTFont(os.path.join(fonts_dir, f))
    upem = t["head"].unitsPerEm
    cmap = t.getBestCmap(); hmtx = t["hmtx"].metrics
    entry = out.setdefault(key, {"w": {}})
    for cp in list(range(32, 256)) + EXTRA:
        g = cmap.get(cp)
        if g and str(cp) not in entry["w"]:
            entry["w"][str(cp)] = round(hmtx[g][0] / upem, 3)
for key, e in out.items():
    letters = [e["w"].get(str(c)) for c in range(97, 123) if e["w"].get(str(c))]
    e["avg"] = round(sum(letters) / len(letters), 3) if letters else 0.55
json.dump(out, open(os.path.join(root, "metrics.json"), "w"), separators=(",", ":"), sort_keys=True)
print(len(out), "fonts")
