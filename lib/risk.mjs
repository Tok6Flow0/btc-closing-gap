// Reference replay at a fixed base. The actual ledger retains daily sizing.
export function replayRisk(events, base = 100) {
  if (!Number.isFinite(base) || base < 100 || base > 800) throw new RangeError('base');
  const settled = [];
  let debt = 0, rung = 1, net = 0, first = -Infinity, pause = 0, last = -Infinity;
  const limit = .015 * base;
  function drawdown(start) {
    let loss = 0, peakLoss = 0;
    for (let i = settled.length - 1; i >= 0 && settled[i].close >= start; --i) {
      loss -= settled[i].value;
      peakLoss = Math.max(peakLoss, loss);
    }
    return peakLoss;
  }
  for (const {decision,close,bps} of events) {
    if (![decision,close,bps].every(Number.isFinite) || close <= decision || decision < last)
      throw new RangeError('Missing, overlapping or out-of-order observation');
    last = close;
    if (decision < pause) continue;
    const value = Math.round(bps * base * rung * 1e4) / 1e8;
    settled.push({close,value,rung});
    net += value;
    debt = Math.max(0, Math.round((debt - value)*1e8)/1e8);
    if (value < 0) rung = Math.min(5, 2*rung);
    if (value > 0 && !debt) rung = 1;
    if (drawdown(close - 14400 + 1e-6) + 1e-10 >= limit) {
      const repeat = close < first + 86400;
      if (!repeat) first = close;
      pause = Math.max(close + 14400, repeat ? first + 86400 : 0);
    }
    const day = Math.floor((close-14400)/86400)*86400 + 14400;
    if (drawdown(day) + 1e-10 >= 1.3 * limit) pause = Math.max(pause, day + 86400);
  }
  return {count:settled.length,net,settled,pause,debt,rung};
}
