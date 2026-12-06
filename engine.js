// 운명의 탑 계산 엔진 (6.3.12 클라이언트 buildRetreatPreview 규칙 재현)
// 카드 값 0 = 봉식이, 1~7 = 숫자. n층 카드 n장, 1층 = 보험카드(숨김).
const TowerEngine = (() => {
  const DECK = [2, 7, 7, 7, 7, 7, 7, 7];
  // xoshiro128** (주기 2^128−1). 예전 xorshift32는 주기 2^32−1이라 한 판에 난수 ~2,700개를 쓰는
  // 최적 근사 시뮬레이션이 약 161만 판마다 같은 판을 되풀이했음 → 교체(2026-12-06).
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
  const rotl = (x, k) => (x << k) | (x >>> (32 - k));
  function rnd() {
    const r = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
    const t = s1 << 9;
    s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3; s2 ^= t; s3 = rotl(s3, 11);
    return r / 4294967296;
  }
  function reseed(s) {  // splitmix32로 시드 하나를 상태 4개로 펼침
    let x = (s >>> 0) || 0x2545F491;
    const sm = () => {
      x = (x + 0x9E3779B9) | 0;
      let z = x;
      z = Math.imul(z ^ (z >>> 16), 0x85EBCA6B);
      z = Math.imul(z ^ (z >>> 13), 0xC2B2AE35);
      return (z ^ (z >>> 16)) | 0;
    };
    s0 = sm(); s1 = sm(); s2 = sm(); s3 = sm();
    if (!(s0 | s1 | s2 | s3)) s0 = 1;
  }
  reseed(0x2545F491);

  function draw(pool, st) {
    let r = Math.floor(rnd() * st.n);
    for (let v = 0; v < 8; v++) { if (r < pool[v]) { pool[v]--; st.n--; return v; } r -= pool[v]; }
    throw new Error('empty pool');
  }
  function collide(prev, i, v) {
    if (i > 0 && i - 1 < prev.length && prev[i - 1] === v) return true;
    return i < prev.length && prev[i] === v;
  }
  function isSet(c) { if (!c.length || c[0] === 0) return false; for (const x of c) if (x !== c[0]) return false; return true; }
  function payout(st) {
    let r = st.sum * st.s;
    if (st.f === 8) r *= st.insUsed ? 2 : 4;
    return r;
  }
  // 다음 층을 뽑아 규칙대로 처리. 실패면 false, 성공이면 st를 다음 층으로 갱신.
  function step(st) {
    const n = st.f + 1, prev = st.last, pool = st.pool, cards = new Array(n);
    for (let i = 0; i < n; i++) cards[i] = draw(pool, st);
    if (st.f >= 2 && cards.indexOf(0) < 0) {
      for (let i = 0; i < n; i++) {
        if (!collide(prev, i, cards[i])) continue;
        if (st.insUsed) return false;
        const w = draw(pool, st); st.insUsed = true; cards[i] = w;
        if (w === 0) break;
        if (collide(prev, i, w)) return false;
      }
    }
    if (isSet(cards)) st.s = n;
    st.f = n; st.last = cards; st.sum = cards.reduce((a, b) => a + b, 0);
    return true;
  }
  function clone(st) { return { f: st.f, last: st.last, pool: st.pool.slice(), n: st.n, insUsed: st.insUsed, s: st.s, sum: st.sum }; }

  // 근사(복원 추출) 다음 층 기대 코인: 다음 층에서 바로 퇴각할 때의 기대값
  function nextEV(st) {
    const n = st.f + 1, prev = st.last, N = st.n, q = st.pool.map(c => c / N), q0 = q[0];
    if (q0 >= 1) return 0;
    const qp = q.map(x => x / (1 - q0));
    let mu = 0; for (let v = 1; v < 8; v++) mu += v * q[v];
    const muP = mu / (1 - q0), p0none = (1 - q0) ** n;
    const fac = ins => n === 8 ? (ins ? 2 : 4) : 1;
    let ev = (n * mu - p0none * n * muP) * st.s * fac(st.insUsed);
    let A = st.insUsed ? [0, 0] : [1, 0], U = st.insUsed ? [1, 0] : [0, 0], Z = [0, 0];
    for (let i = 0; i < n; i++) {
      const F = new Set(); if (i > 0) F.add(prev[i - 1]); if (i < prev.length) F.add(prev[i]); F.delete(0);
      let c = 0, aSum = 0, qF = 0, bSum = 0;
      for (let v = 1; v < 8; v++) { if (F.has(v)) { c += qp[v]; qF += q[v]; } else { aSum += v * qp[v]; bSum += v * q[v]; } }
      const nZ = [Z[0] + A[0] * c * q0, Z[1] + Z[0] * muP + A[1] * c * q0];
      const keepU = 1 - q0 - qF;
      const nU = [U[0] * (1 - c) + A[0] * c * keepU, U[1] * (1 - c) + U[0] * aSum + A[1] * c * keepU + A[0] * c * bSum];
      const nA = [A[0] * (1 - c), A[1] * (1 - c) + A[0] * aSum];
      A = nA; U = nU; Z = nZ;
    }
    ev += p0none * st.s * (A[1] * fac(false) + U[1] * fac(true) + Z[1] * fac(true));
    for (let v = 1; v < 8; v++) if (!prev.includes(v)) ev += (q[v] ** n) * n * v * (n - st.s) * fac(st.insUsed);
    return ev;
  }
  function myopicContinue(st) { return st.f < 8 && (st.f < 2 || nextEV(st) > payout(st)); }
  function rollout(st) {
    while (myopicContinue(st)) if (!step(st)) return 0;
    return payout(st);
  }

  // 화면 입력 → 상태. floors: [[2층 카드], [3층], ...] (보험 교체 반영된 화면 카드), ins: null | {value, original}
  function makeState(floors, ins) {
    const pool = DECK.slice(), errors = [];
    const take = v => { pool[v]--; };
    for (const fl of floors) for (const v of fl) take(v);
    if (ins) take(ins.original);
    for (let v = 0; v < 8; v++) if (pool[v] < 0) errors.push(v === 0 ? '봉식이 카드는 2장뿐입니다' : `${v} 카드는 7장뿐입니다`);
    let s = 1;
    floors.forEach((fl, k) => { if (isSet(fl)) s = k + 2; });
    const f = floors.length ? floors.length + 1 : 1, last = floors.length ? floors[floors.length - 1] : [];
    if (f > 8) errors.push('8층까지만 있습니다');
    for (let k = 1; k < floors.length; k++) {
      const prev = floors[k - 1], cur = floors[k];
      if (cur.includes(0)) continue;
      const hits = cur.map((v, i) => collide(prev, i, v)).filter(Boolean).length;
      if (hits > 0 && !ins) errors.push(`${k + 2}층에 겹치는 카드가 있는데 보험이 '아직 안 씀'으로 되어 있습니다`);
      else if (hits > 1) errors.push(`${k + 2}층에 겹치는 카드가 ${hits}장입니다 (보험은 1번뿐)`);
    }
    const st = { f, last, pool, n: pool.reduce((a, b) => a + b, 0), insUsed: !!ins, s, sum: last.reduce((a, b) => a + b, 0) };
    return { st, errors };
  }

  // 메인 계산
  function analyze(st0, opt = {}) {
    const NA = opt.nAlways || 200000, K1 = opt.k1 || 3000, K2 = opt.k2 || 200;
    reseed(opt.seed || 12345);
    const res = { f: st0.f, now: st0.f >= 2 ? payout(st0) : null, s: st0.s, insUsed: st0.insUsed };
    if (st0.f >= 8) { res.done = true; return res; }
    // 계속 도전 가정: 층별 도달 확률·그 층에서 멈출 때 기대값
    const reach = new Float64Array(9), ev = new Float64Array(9);
    for (let r = 0; r < NA; r++) {
      const st = clone(st0);
      while (st.f < 8) { if (!step(st)) break; reach[st.f]++; ev[st.f] += payout(st); }
    }
    res.floors = [];
    for (let k = st0.f + 1; k <= 8; k++) res.floors.push({ floor: k, reach: reach[k] / NA, ev: ev[k] / NA });
    res.nextSafe = reach[st0.f + 1] / NA;
    res.always = ev[8] / NA;
    // 최적(근사): 한 층 뒤까지 직접 비교 + 그 뒤는 한 층 앞을 보는 규칙으로 굴림
    let cont = 0, contSE = 0, my1 = 0;
    const vals = new Float64Array(K1);
    for (let a = 0; a < K1; a++) {
      const st = clone(st0); let v = 0, m = 0;
      if (step(st)) {
        const r1 = payout(st);
        if (st.f >= 8) v = m = r1;
        else if (!myopicContinue(st)) {
          let c = 0; for (let b = 0; b < K2; b++) { const t = clone(st); c += step(t) ? rollout(t) : 0; }
          v = Math.max(r1, c / K2); m = r1;
        } else { let c = 0; for (let b = 0; b < K2; b++) c += rollout(clone(st)); v = Math.max(r1, c / K2); m = c / K2; }
      }
      vals[a] = v; cont += v; my1 += m;
    }
    cont /= K1;
    for (const v of vals) contSE += (v - cont) ** 2;
    res.cont = cont; res.contSE = Math.sqrt(contSE / (K1 - 1) / K1);
    res.best = res.now == null ? cont : Math.max(res.now, cont);
    res.go = res.now == null || cont > res.now;
    res.myopicGo = myopicContinue(st0);
    res.myopic = res.myopicGo ? my1 / K1 : res.now;
    return res;
  }
  return { DECK, makeState, analyze, step, clone, payout, nextEV, collide, isSet, reseed, rollout };
})();
if (typeof module !== 'undefined') module.exports = TowerEngine;
