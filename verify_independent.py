"""엔진(engine.js)과 독립 구현 대조.
- 51장을 통째로 섞어 1층(보험)·2~8층에 순서대로 깔고(36장), buildRetreatPreview 디스어셈블을 그대로 옮긴 판정으로 진행.
- 엔진은 보험카드를 '필요할 때 남은 카드에서' 뽑는 방식이므로, 두 결과가 같으면 그 단순화가 맞다는 뜻.
사용: python verify_independent.py [판 수]
"""
import random, sys, json

N = int(sys.argv[1]) if len(sys.argv) > 1 else 300000
DECK = [0] * 2 + [v for v in range(1, 8) for _ in range(7)]

def has_collision(prev, i, v):          # InfoTowerFloor::hasCardCollision
    if i == 0:
        return len(prev) > 0 and prev[0] == v
    if i - 1 < len(prev) and prev[i - 1] == v:
        return True
    return i < len(prev) and prev[i] == v

def is_set(cards):                      # InfoTowerFloor::isSet
    return bool(cards) and cards[0] != 0 and all(c == cards[0] for c in cards)

def play(rng, target):
    d = DECK[:]; rng.shuffle(d)
    insurance = d[0]; pos = 1
    floors = [[insurance]]
    used = False; setm = 1
    # 2층: 공개(1층과 비교 안 함 가정)
    cur = d[pos:pos + 2]; pos += 2
    if is_set(cur): setm = 2
    floors.append(cur); f = 2
    reach = {2: (sum(cur) * setm)}
    while f < target:
        n = f + 1; orig = d[pos:pos + n]; pos += n; cards = orig[:]
        prev = floors[-1]; ok = True
        if 0 not in orig:                                    # wmemchr(봉식이)
            for i in range(n):
                if not has_collision(prev, i, cards[i]): continue
                if used: ok = False; break
                cards[i] = insurance; used = True
                if insurance == 0: break
                if has_collision(prev, i, insurance): ok = False; break
        if not ok:
            return reach, 0
        if is_set(cards): setm = n                           # csel w11, w22, w11
        pt = sum(cards) * setm                               # getPoint * w26
        if n == 8: pt <<= 1                                  # 완주
        if n == 8 and not used: pt <<= 1                     # 잭팟
        floors.append(cards); f = n; reach[n] = pt
    return reach, reach[f]

rng = random.Random(20261203)
res = {}
for target in (3, 4, 8):
    tot = 0; reachc = {k: 0 for k in range(2, 9)}; evk = {k: 0 for k in range(2, 9)}
    for _ in range(N):
        r, pay = play(rng, target); tot += pay
        for k, v in r.items(): reachc[k] += 1; evk[k] += v
    res[target] = tot / N
    print(f'목표 {target}층: 평균 {tot / N:.3f}')
    if target == 8:
        print('  도달', ' '.join(f'{k}층 {reachc[k] / N * 100:.2f}%' for k in range(2, 9)))
        print('  그 층 퇴각 기대', ' '.join(f'{k}층 {evk[k] / N:.3f}' for k in range(2, 9)))
