"""계산기 빌드: page.html 의 /*ENGINE*/ 에 engine.js, /*DIST*/ 에 hist_opt.json 분포를 넣어 index.html 생성."""
import json, sys
from pathlib import Path
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
here = Path(__file__).resolve().parent
page = (here / "page.html").read_text(encoding="utf-8")
eng = (here / "engine.js").read_text(encoding="utf-8")
d = json.loads((here / "hist_opt.json").read_text())
N = d["n"]; h = {int(k): v for k, v in d["hist"].items()}
mean = sum(k * v for k, v in h.items()) / N
dist = {"n": N, "mean": mean, "p": sorted([k, v] for k, v in h.items())}
assert "/*ENGINE*/" in page and "/*DIST*/null" in page
out = page.replace("/*ENGINE*/", eng).replace("/*DIST*/null", json.dumps(dist, separators=(",", ":")))
(here / "index.html").write_text(out, encoding="utf-8")
print(f"index.html: 판 {N:,}, 평균 {mean:.3f}")
