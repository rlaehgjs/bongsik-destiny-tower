"""opt_parts/hist_opt_*.json 합치기 → hist_opt.json + 최적플레이_코인분포.md

반복 검사: 진짜 독립이면 드문 값(전체 판 수 ≤ 부분 수×3)의 부분별 개수가 포아송처럼 들쭉날쭉해야 함.
(예전 xorshift32 결과는 576이 3,070,000판 묶음마다 정확히 2번씩 → 주기 반복이었음)
"""
import glob
import json
import math
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
D = Path(__file__).resolve().parent
parts = sorted(glob.glob(str(D / "opt_parts" / "hist_opt_*.json")))
tot, K, h, per, ns = 0, None, {}, [], []
for f in parts:
    d = json.load(open(f, encoding="utf-8"))
    tot += d["n"]
    ns.append(d["n"])
    K = d["K"]
    per.append(d["hist"])
    for k, v in d["hist"].items():
        h[int(k)] = h.get(int(k), 0) + v
assert sum(h.values()) == tot
print(f"부분 {len(parts)}개, {tot:,}판, K={K}")

mean = sum(k * v for k, v in h.items()) / tot
sd = math.sqrt(sum(v * (k - mean) ** 2 for k, v in h.items()) / tot)
print(f"평균 {mean:.4f} (±{sd / math.sqrt(tot):.4f}), sd {sd:.3f}, 실패 {h.get(0, 0) / tot:.4%}, 최고 {max(h)}")

# 반복 검사: 드문 값들의 부분별 개수 분산/평균 (포아송이면 ≈1, 주기 반복이면 ≈0)
rare = [k for k, v in h.items() if len(parts) <= v <= 3 * len(parts)]
ratios = []
for k in rare:
    xs = [p.get(str(k), 0) for p in per]
    es = [h[k] * n / tot for n in ns]  # 부분 크기에 비례한 기대 개수
    ratios.append(sum((x - e) ** 2 / e for x, e in zip(xs, es)) / (len(xs) - 1))
if ratios:
    r = sum(ratios) / len(ratios)
    print(f"반복 검사: 드문 값 {len(rare)}개의 부분별 분산/평균 평균 = {r:.2f} (포아송≈1, 반복이면≈0)")
    assert r > 0.5, "부분 결과가 너무 똑같음 → 난수 반복 의심"

json.dump({"n": tot, "K": K, "hist": {str(k): h[k] for k in sorted(h)}}, open(D / "hist_opt.json", "w", encoding="utf-8"))

lines = [
    "# 운명의 탑 한 판 코인 분포 (최적 근사 플레이)",
    "",
    f"- 시뮬레이션 {tot:,}판 (`sim_opt.js`, 난수 xoshiro128**, 시드 {len(parts)}개, 매 층 지금 코인 vs {K}번 굴린 '계속' 기대값으로 결정), "
    f"평균 **{mean:.3f}코인**, 표준편차 {sd:.2f}, 실패 {h.get(0, 0) / tot:.2%}, 최고 {max(h)}.",
    "- 규칙: RULES.md. 2층이 보험카드와 비교되지 않는다고 가정. 확률은 소수(1 = 100%)로 8자리까지(1억 판 → 한 판 ≈ 0.00000001). 0.01 근처 값의 오차 ±0.00001 정도.",
    "- 2026-12-06 이전 판(100,100,000판)은 난수 주기(xorshift32, 약 161만 판마다 반복) 때문에 실제로는 서로 다른 판 약 160만 개였음 → 다시 계산.",
    "",
    "| 코인 | 확률 | 이 코인 이상 | 판 수 |",
    "|---:|---:|---:|---:|",
]
above = tot
for k in sorted(h):
    lines.append(f"| {k} | {h[k] / tot:.8f} | {above / tot:.8f} | {h[k]:,} |")
    above -= h[k]
(D / "최적플레이_코인분포.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("hist_opt.json, 최적플레이_코인분포.md 저장")
