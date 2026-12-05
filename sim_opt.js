// 최적 근사 정책(매 층: 지금 코인 vs K번 굴린 '계속' 기대값)으로 한 판 코인 분포 → hist_opt_<seed>.json
// 사용: node sim_opt.js <seed> <판 수> [K]
const E = require('./engine.js'), fs = require('fs');
const seed = +process.argv[2], N = +process.argv[3], K = +(process.argv[4] || 200);
E.reseed(seed);
const start = () => E.makeState([], null).st;
function play() {
  const st = start();
  if (!E.step(st)) return 0;
  while (st.f < 8) {
    const now = E.payout(st);
    let c = 0;
    for (let k = 0; k < K; k++) { const t = E.clone(st); c += E.step(t) ? E.rollout(t) : 0; }
    if (c / K <= now) return now;
    if (!E.step(st)) return 0;
  }
  return E.payout(st);
}
const h = {};
for (let i = 0; i < N; i++) { const v = play(); h[v] = (h[v] || 0) + 1; }
fs.writeFileSync(`hist_opt_${seed}.json`, JSON.stringify({ n: N, K, hist: h }));
