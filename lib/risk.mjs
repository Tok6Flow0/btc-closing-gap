// Fixed-base research only. The Paper ledger handles daily sizing.
// The historical v10 option reproduces the original published comparison.
export function replayRisk(events, base = 100, riskVersion = 'v11') {
  if (!Number.isFinite(base) || base < 100 || base > 800) throw new RangeError('base');
  if (!['v10','v11'].includes(riskVersion)) throw new RangeError('riskVersion');
  const settled = [], alerts = [];
  let debt = 0, rung = 1, net = 0, first = -Infinity, pause = 0, last = -Infinity;
  const limit = .015 * base, dailyLimit = .0195 * base;
  function drawdown(start, includeStart) {
    let loss = 0, peakLoss = 0;
    for (let i = settled.length - 1; i >= 0; --i) {
      if (settled[i].close < start || (!includeStart && settled[i].close === start)) break;
      loss -= settled[i].value;
      peakLoss = Math.max(peakLoss, loss);
    }
    return peakLoss;
  }
  for (const {decision,close,bps} of events) {
    if (![decision,close,bps].every(Number.isFinite) || close <= decision || decision < last)
      throw new RangeError('Missing, overlapping or out-of-order observation');
    last = close;
    if (riskVersion === 'v10' && decision < pause) continue;
    const value = Math.round(bps * base * rung * 1e4) / 1e8;
    // Compute both sides of each crossing within the same time window.
    // Midnight in Barbados is 04:00 UTC. The four-hour left endpoint is open.
    const day = Math.floor((close-14400)/86400)*86400 + 14400;
    const priorFour = drawdown(close - 14400, false);
    const priorDay = drawdown(day, true);
    const fourHour = Math.max(0, priorFour - value);
    const daily = Math.max(0, priorDay - value);
    settled.push({close,value,rung});
    net += value;
    debt = Math.max(0, Math.round((debt - value)*1e8)/1e8);
    if (value < 0) rung = Math.min(5, 2*rung);
    if (value > 0 && !debt) rung = 1;
    if (riskVersion === 'v11') {
      if (priorFour + 1e-10 < limit && fourHour + 1e-10 >= limit)
        alerts.push({close,period:'fourHour',drawdown:fourHour,limit});
      if (priorDay + 1e-10 < dailyLimit && daily + 1e-10 >= dailyLimit)
        alerts.push({close,period:'daily',drawdown:daily,limit:dailyLimit});
      continue;
    }
    if (fourHour + 1e-10 >= limit) {
      const repeat = close < first + 86400;
      if (!repeat) first = close;
      pause = Math.max(close + 14400, repeat ? first + 86400 : 0);
    }
    if (daily + 1e-10 >= dailyLimit) pause = Math.max(pause, day + 86400);
  }
  return {count:settled.length,net,settled,pause,debt,rung,alerts};
}
