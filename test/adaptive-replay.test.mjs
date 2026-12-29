import assert from 'node:assert/strict';
import test from 'node:test';
import { describe, replayAdaptive } from '../research/adaptive.mjs';

const bar = price => [price,price,price,price,1];
function sample(q, side=1, direction=side) {
  const rows = [{q, first:{side,direction,baseline:side}}];
  const bars = Object.fromEntries(Array.from({length:11}, (_,i) => [q+360+i*60, bar(100)]));
  return {rows,bars};
}

test('profit targets use the limit and charge taker fees on both fills', () => {
  for (const side of [1,-1]) {
    const input = sample(0,side);
    input.bars[420] = side === 1 ? [100,101,100,100,1] : [100,100,99,100,1];
    const {series} = replayAdaptive([input]);
    const [trade] = series.adaptiveTarget;
    const ratio = (1+side*.00025)*(1+side*.0025);
    assert.equal(trade.reason,'target');
    assert.ok(Math.abs(trade.bps - (10000*side*(ratio-1)-5*(1+ratio))) < 1e-9);
    assert.equal(series.adaptive[0].bps,-10);
    assert.equal(series.v11[0].bps,-10);
  }
});

test('ambiguous bars count as stops and a gap can fill at a worse open', () => {
  for (const side of [1,-1]) {
    const input = sample(0,side);
    input.bars[420] = [100,101,99,100,1];
    const [trade] = replayAdaptive([input]).series.adaptiveTarget;
    assert.equal(trade.reason,'stop');
    const stop = (1+side*.00025)*(1-side*.005);
    assert.ok(Math.abs(trade.bps - (10000*side*(stop-1)-5*(1+stop))) < 1e-9);
    input.bars[420] = bar(100-2*side);
    assert.ok(replayAdaptive([input]).series.adaptiveTarget[0].bps < -209);
  }
});

test('prior disagreement marks survive missing paths and stop exits without lookahead', () => {
  const periods = Array.from({length:9}, (_,i) => sample(900*i,-1,1));
  periods.forEach(({bars},i) => {
    bars[900*i+420] = bar(101);
    bars[900*i+960] = bar(100.1);
  });
  delete periods[0].bars[600];
  const {series, decisions} = replayAdaptive(periods);
  assert.equal(decisions,9);
  assert.equal(series.v11.length,8);
  assert.deepEqual(series.adaptive.map(e => e.side),[-1,-1,-1,-1,-1,-1,-1,1]);
  // The current quarter cannot change its own direction.
  periods[8].bars[8*900+960] = bar(90);
  assert.equal(replayAdaptive(periods).series.adaptive.at(-1).side,1);
  // A missing reference price must leave the history one observation short.
  delete periods[0].bars[960];
  assert.equal(replayAdaptive(periods).series.adaptive.at(-1).side,-1);
});

test('second looks use their own entry, shared boundaries count once and gaps stay missing', () => {
  const input = sample(0);
  input.rows[0] = {q:0,first:null,second:{side:-1,direction:-1,baseline:1}};
  input.bars[360] = bar(80);
  const result = describe(replayAdaptive([input,input]));
  assert.equal(result.quarters,1);
  assert.equal(result.covered,1);
  assert.equal(result.secondLooks,1);
  assert.equal(result.v11.meanNetBp,-10);
  assert.equal(result.adaptiveTarget.winPct,0);
  assert.throws(() => replayAdaptive([sample(900),input]),RangeError);
  delete input.bars[720];
  const gap = describe(replayAdaptive([input]));
  assert.equal(gap.missingPaths,1);
  assert.equal(gap.v11.meanNetBp,null);
  assert.equal(gap.adaptive.winPct,null);
  assert.equal(gap.adaptiveTargetVsV11,null);
  assert.equal(gap.winRateDeltaPctPoints,null);
});

test('win-rate intervals pair the same net wins and losses in percentage points',()=>{
  const periods=[0,14400,28800].map(q=>sample(q));
  // After the target is touched, two paths reverse and one remains profitable.
  for(const {rows:[{q}],bars} of periods) bars[q+420]=[100,101,100,100,1];
  periods[2].bars[28800+960]=bar(100.3);
  const summary=describe(replayAdaptive(periods));
  const diff=summary.winRateDeltaPctPoints;
  assert.equal(diff.count,3);
  assert.equal(diff.blocks,3);
  assert.equal(diff.delta,200/3);
  assert.deepEqual(diff.interval,[0,100]);
  assert.ok(Math.abs(diff.delta-(summary.adaptiveTarget.winPct-summary.v11.winPct))<1e-10);
});

test('matched controls use the same second look and stop clock', () => {
  const input = sample(0);
  input.rows[0] = {q:0,first:null,second:{side:1,direction:-1,baseline:-1}};
  input.bars[660] = [100,101,100,100,1];
  const {series} = replayAdaptive([input]);
  for (const key of ['mixed','follow','v11','adaptive','adaptiveTarget']) {
    const [trade] = series[key];
    assert.equal(trade.decision,600);
    assert.ok(Math.abs(trade.fees-5*trade.turnover)<1e-10);
    assert.equal(trade.raw-trade.fees,trade.bps);
  }
  assert.equal(series.follow[0].reason,'stop');
  assert.equal(series.mixed[0].close,720);
  assert.equal(series.adaptiveTarget[0].close,720);
  assert.equal(series.v11[0].close,960);
});
