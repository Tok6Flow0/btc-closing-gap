import { pathToFileURL } from 'node:url';
import { adapt } from '../lib/adapt.mjs';
import { economics } from '../lib/economics.mjs';
import { prepare } from './replay.mjs';
import { paired } from './uncertainty.mjs';

function valid(bar) {
  return Array.isArray(bar) && bar.length >= 5 &&
    bar.slice(0, 5).every(x => Number.isFinite(x) && x > 0);
}

// Every candidate uses the same next-minute entry proxy and the same path.
// A bar touching both barriers counts as a stop. Only stops slip on gaps.
function outcome(bars, q, start, end, side, takeProfit, frictionBps) {
  const entry = bars[start][0];
  const limit = entry * (1 + side * .00025);
  const stop = limit * (1 - side * .005);
  const target = limit * (1 + side * .0025);
  let exit = bars[end][0], close = end, reason = 'time';
  for (let t = start; t < end; t += 60) {
    const [open, high, low] = bars[t];
    if (side === 1 ? low <= stop : high >= stop) {
      exit = side * (open - stop) < 0 ? open : stop;
      close = t + 60;
      reason = 'stop';
      break;
    }
    if (takeProfit && (side === 1 ? high >= target : low <= target)) {
      exit = target;
      close = t + 60;
      reason = 'target';
      break;
    }
  }
  const {net, raw, fees} = economics({side, entry, exit, entryBps:5, exitBps:5, frictionBps});
  return {q, decision:start-60, close, side, second:start === q + 660, reason,
    bps:net, raw, fees, frictionBps, turnover:1 + exit / entry};
}

// Supply chronological OKX archives. Count a shared boundary quarter once,
// using the first archive with a signal, without screening for its outcome.
export function replayAdaptive(periods, {lag=60, frictionBps=0}={}) {
  if (![0,60,120].includes(lag)) throw new RangeError('Exit lag');
  const series = {mixed:[], follow:[], v11:[], adaptive:[], adaptiveTarget:[]};
  let previous = -Infinity, lastSignal = -Infinity, quarters = 0, decisions = 0;
  const history = [];
  for (const {rows, bars} of periods) {
    for (const {q,first,second} of rows) {
      if (!Number.isSafeInteger(q) || q % 900 || q < previous)
        throw new RangeError('Expected chronological UTC quarters');
      if (q !== previous) quarters++;
      previous = q;
      const edge = first || second;
      if (!edge || q === lastSignal) continue;
      lastSignal = q;
      decisions++;
      const start = q + (first ? 360 : 660);
      const end = q + 900 + lag;
      const {side} = adapt(edge, q, history);

      // The following quarter's earliest check is q+1200. The q+960 mark
      // has completed by then. It is independent of fills, stops and lag.
      if (edge.side !== edge.direction && valid(bars[start]) && valid(bars[q+960])) {
        const value = 10000 * edge.direction * (bars[q+960][0] / bars[start][0] - 1);
        history.push({q, value});
      }
      let complete = true;
      for (let t = start; t <= end; t += 60) {
        if (!valid(bars[t])) { complete = false; break; }
      }
      if (!complete) continue;
      const trade = (s, tp=false) => outcome(bars, q, start, end, s, tp, frictionBps);
      series.mixed.push(trade(edge.baseline));
      series.follow.push(trade(edge.direction));
      series.v11.push(trade(edge.side));
      series.adaptive.push(trade(side));
      series.adaptiveTarget.push(trade(side, true));
    }
  }
  return {quarters, decisions, series};
}

export function describe({quarters, decisions, series}) {
  const {v11, adaptive, adaptiveTarget} = series;
  // Keep the same four-hour block draws for both metrics. Indicator means
  // use percentage points, with exactly flat net returns counted as nonwins.
  const winIndicators = events => events.map(({q,side,bps})=>({q,side,bps:bps>0?100:0}));
  function stats(events) {
    const n = events.length;
    const wins = events.filter(e => e.bps > 0).length;
    return {wins, winPct:n ? 100*wins/n : null,
      meanNetBp:n ? events.reduce((sum,e) => sum + e.bps, 0)/n : null,
      stops:events.filter(e => e.reason === 'stop').length,
      targets:events.filter(e => e.reason === 'target').length};
  }
  return {quarters, decisions, covered:v11.length, missingPaths:decisions-v11.length,
    secondLooks:v11.filter(e => e.second).length,
    v11:stats(v11), adaptive:stats(adaptive), adaptiveTarget:stats(adaptiveTarget),
    adaptiveVsV11:paired(v11, adaptive), adaptiveTargetVsV11:paired(v11, adaptiveTarget),
    winRateDeltaPctPoints:paired(winIndicators(v11),winIndicators(adaptiveTarget)),
    targetEffect:paired(adaptive, adaptiveTarget)};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const inputs = process.argv.slice(2);
  if (!inputs.length) throw new Error('Supply one or more chronological market directories');
  const periods = inputs.map(dir => prepare(dir, 'okx'));
  for (const [lag, frictionBps] of [[60,0],[0,0],[120,0],[60,2]]) {
    const result = replayAdaptive(periods, {lag, frictionBps});
    console.log(JSON.stringify({lag, frictionBps, ...describe(result)}));
  }
}
