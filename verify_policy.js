// 1) '최적(근사)' 값이 부풀려졌는지: 결정에 쓴 추정과 독립된 새 판으로 실제 결과를 측정
// 2) 3000코인 확률을 합성곱이 아닌 직접 시뮬레이션으로 재확인
const E = require('./engine.js');
E.reseed(31337);
const start = () => E.makeState([], null).st;

// (1) 매 층: 지금 코인 vs (K번 굴린 계속 기대값) 비교로 결정 → 실제 진행은 별도 난수 흐름
function improvedPlay(K) {
  const st = start();
  if (!E.step(st)) return 0;                // 2층(항상 통과)
  while (st.f < 8) {
    const now = E.payout(st);
    let c = 0;
    for (let k = 0; k < K; k++) { const t = E.clone(st); c += E.step(t) ? E.rollout(t) : 0; }
    if (c / K <= now) return now;           // 퇴각
    if (!E.step(st)) return 0;              // 실제 도전(위 추정과 다른 카드)
  }
  return E.payout(st);
}
let s = 0, s2 = 0; const G = 40000;
for (let g = 0; g < G; g++) { const v = improvedPlay(150); s += v; s2 += v * v; }
const m = s / G;
console.log(`개선 정책 실제 평균 ${m.toFixed(2)} ± ${Math.sqrt((s2 / G - m * m) / G).toFixed(2)} (${G}판)`);
let my = 0; for (let g = 0; g < 400000; g++) my += E.rollout(start());
console.log(`한 층 앞 규칙 실제 평균 ${(my / 400000).toFixed(2)}`);

// (2) 직접 시뮬레이션: N판 합계 ≥ 3000 확률 (한 층 앞 규칙)
for (const [N, T] of [[212, 20000], [182, 60000], [226, 20000]]) {
  let hit = 0;
  for (let t = 0; t < T; t++) { let sum = 0; for (let r = 0; r < N; r++) sum += E.rollout(start()); if (sum >= 3000) hit++; }
  const p = hit / T;
  console.log(`${N}판: P(≥3000) = ${(p * 100).toFixed(2)}% ± ${(Math.sqrt(p * (1 - p) / T) * 100).toFixed(2)} (${T}회)`);
}
