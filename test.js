// 검증: 다음 층 안전 확률·다음 층 기대 코인을 정확 열거(비복원)로 계산해 몬테카를로·근사식과 비교
const E = require('./engine.js');

function exactNext(st) {
  const n = st.f + 1, prev = st.last;
  let pSafe = 0, evNext = 0;
  const pool = st.pool.slice();
  // 다음 층 n장 + 보험 1장(필요할 때) 순서대로 뽑는 모든 경우
  function rec(cards, N, prob) {
    if (cards.length === n + 1) {
      const c = cards.slice(0, n), w = cards[n];
      let ok = true, used = st.insUsed;
      if (st.f >= 2 && c.indexOf(0) < 0) {
        for (let i = 0; i < n; i++) {
          if (!E.collide(prev, i, c[i])) continue;
          if (used) { ok = false; break; }
          used = true; c[i] = w;
          if (w === 0) break;
          if (E.collide(prev, i, w)) { ok = false; break; }
        }
      }
      if (ok) {
        pSafe += prob;
        const s = E.isSet(c) ? n : st.s;
        let r = c.reduce((a, b) => a + b, 0) * s;
        if (n === 8) r *= used ? 2 : 4;
        evNext += prob * r;
      }
      return;
    }
    for (let v = 0; v < 8; v++) if (pool[v] > 0) {
      const p = pool[v] / N; pool[v]--; cards.push(v);
      rec(cards, N - 1, prob * p);
      cards.pop(); pool[v]++;
    }
  }
  rec([], st.n, 1);
  return { pSafe, evNext };
}

const cases = [
  { name: '2층 [3,5], 보험 있음', floors: [[3, 5]], ins: null },
  { name: '2층 [3,3](세트), 보험 있음', floors: [[3, 3]], ins: null },
  { name: '3층 [1,4,4], 보험 씀(6, 원래 4)', floors: [[2, 6], [1, 4, 6]], ins: { value: 6, original: 4 } },
  { name: '3층 [7,1,2], 보험 있음', floors: [[2, 5], [7, 1, 2]], ins: null },
];
for (const c of cases) {
  const { st, errors } = E.makeState(c.floors, c.ins);
  const ex = exactNext(st);
  const t0 = Date.now();
  const res = E.analyze(st, { nAlways: 200000, k1: 2000, k2: 150 });
  const ms = Date.now() - t0;
  console.log(c.name, errors.join('/') || '');
  console.log(`  안전 확률  정확 ${ex.pSafe.toFixed(4)}  MC ${res.nextSafe.toFixed(4)}`);
  console.log(`  다음층 기대 정확 ${ex.evNext.toFixed(3)}  MC ${res.floors[0].ev.toFixed(3)}  근사식 ${E.nextEV(st).toFixed(3)}`);
  console.log(`  지금 ${res.now}  끝까지 ${res.always.toFixed(2)}  한층앞규칙 ${res.myopic.toFixed(2)}  최적근사 ${res.best.toFixed(2)} (계속 ${res.cont.toFixed(2)}±${res.contSE.toFixed(2)}) ${res.go ? '도전' : '퇴각'}  ${ms}ms`);
  console.log('  ', res.floors.map(f => `${f.floor}층 ${(f.reach * 100).toFixed(1)}% ${f.ev.toFixed(2)}`).join(' | '));
}
// 시작 전(열쇠 1개) 기대값
{
  const { st } = E.makeState([], null);
  const t0 = Date.now();
  const res = E.analyze(st, { nAlways: 300000, k1: 3000, k2: 200 });
  console.log('시작 전', Date.now() - t0, 'ms', res.floors.map(f => `${f.floor}층 ${(f.reach * 100).toFixed(1)}% ${f.ev.toFixed(2)}`).join(' | '));
  console.log(`  끝까지 ${res.always.toFixed(2)}  한층앞 ${res.myopic.toFixed(2)}  최적근사 ${res.best.toFixed(2)}±${res.contSE.toFixed(2)}`);
}
