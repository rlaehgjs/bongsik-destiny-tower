"""설명문 빌드: page.html 의 /*DIST*/·/*FUND*/ 자리에 시뮬레이션 결과를 넣어 index.html 생성.
사용: python build_guide.py [../hist_opt.json]
- DIST: 한 판 코인 분포(판 수·평균·표준편차·[코인, 판 수] 목록)
- FUND: 과금 금액별 입장권·평균·80% 범위·3,000/6,000/9,000 이상 확률(한 판 분포를 판 수만큼 합성곱)
"""
import itertools, json, math, sys
from pathlib import Path
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import numpy as np

here = Path(__file__).resolve().parent
src = Path(sys.argv[1]) if len(sys.argv) > 1 else here.parent / "hist_opt.json"
d = json.loads(src.read_text())
N = d["n"]; h = {int(k): v for k, v in d["hist"].items()}
p = np.zeros(max(h) + 1)
for k, v in h.items():
    p[k] = v / N
mean = float((np.arange(len(p)) * p).sum()); sd = math.sqrt(float((np.arange(len(p)) ** 2 * p).sum()) - mean ** 2)

def total(n):
    L = 1 << int(np.ceil(np.log2(len(p) * n + 1)))
    r = np.fft.irfft(np.fft.rfft(p, L) ** n, L); r[r < 0] = 0
    return r / r.sum()

def ptxt(q):
    if q >= 0.99995: return "≈100%" if q < 1 - 1e-9 else "100%"
    if q < 1e-9: return "0%"
    if q < 0.001:
        x = 1 / q; m = 10 ** (len(str(int(x))) - 2)
        return "약 %s분의 1" % f"{round(x / m) * m:,}"
    if q < 0.01: return "%.2f%%" % (q * 100)
    return "%.1f%%" % (q * 100)

PACK = [(11000, 72, "1만1천"), (32000, 240, "3만2천"), (109000, 750, "10만9천")]
best = {}
for cnt in itertools.product(range(6), repeat=3):
    cost = sum(c * pk[0] for c, pk in zip(cnt, PACK)); t = 140 + sum(c * pk[1] for c, pk in zip(cnt, PACK))
    if t not in best or best[t][0] > cost:
        best[t] = (cost, cnt)
rows, top = [], 0
for t, (cost, cnt) in sorted(best.items(), key=lambda x: (x[1][0], -x[0])):
    if t <= top or cost > 96000:
        continue
    top = t
    r = total(t); c = np.cumsum(r)
    lo, hi = int(np.searchsorted(c, 0.1)), int(np.searchsorted(c, 0.9))
    label = " + ".join(f"{pk[2]}×{n}" if n > 1 else pk[2] for n, pk in zip(cnt, PACK) if n) or "–"
    rows.append({"cost": cost, "label": label, "t": t, "mean": t * mean, "lo": lo, "hi": hi,
                 "q3": float(r[3000:].sum()), "q6": float(r[6000:].sum()), "q9": float(r[9000:].sum())})
for r in rows:
    r["p3"], r["p6"], r["p9"] = (f"{min(1.0, max(0.0, r.pop(k))):.6%}" for k in ("q3", "q6", "q9"))  # 표는 % 소수 6자리(1억 판 → 10^-8)

def goal(key, thr):
    out = []
    for r in rows:
        q = float(total(r["t"])[thr:].sum())
        if q >= 0.5 and not out:
            out.append(f'{r["cost"]:,}원({ptxt(q)})')
        if q >= 0.999:
            if out and not out[0].startswith(f'{r["cost"]:,}원'):
                out.append(f'확실하게는 {r["cost"]:,}원')
            break
    return ", ".join(out)

free = total(140)
keys = {"free": f"{round(140 * mean, -1):,.0f}", "freeP": ptxt(float(free[3000:].sum())),
        "g1": goal("g1", 3000), "g2": goal("g2", 6000), "g3": goal("g3", 9000)}
DIST = {"n": N, "mean": mean, "sd": sd, "p": sorted([k, v] for k, v in h.items())}
def dayrow(t):
    r = total(t); c = np.cumsum(r)
    return {"t": t, "mean": round(t * mean), "lo": int(np.searchsorted(c, 0.1)), "hi": int(np.searchsorted(c, 0.9)),
            "p": f"{min(1.0, max(0.0, float(r[3000:].sum()))):.6%}"}

# 무과금 기간별(이벤트가 d일이라면): 하루 10장(매일 5 + 광고 2 + 상점 3) / 하루 7장(상점 교환 없이)
DAYS = [{"d": dd, "a": dayrow(10 * dd), "b": dayrow(7 * dd)} for dd in range(14, 35)]
for x in DAYS:
    print(x["d"], x["a"]["p"], x["b"]["p"])
FUND = {"rows": rows, "keys": keys, "days": DAYS}
page = (here / "page.html").read_text(encoding="utf-8")
assert "/*DIST*/null" in page and "/*FUND*/null" in page
page = page.replace("/*DIST*/null", json.dumps(DIST, separators=(",", ":"))).replace("/*FUND*/null", json.dumps(FUND, ensure_ascii=False, separators=(",", ":")))
(here / "index.html").write_text(page, encoding="utf-8")
print(f"판 {N:,} 평균 {mean:.3f} 표준편차 {sd:.2f}")
for r in rows: print(r)
print(keys)
