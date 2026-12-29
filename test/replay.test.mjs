import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, summary, replayArgs } from '../research/replay.mjs';

const data = () => ({rows:[{q:0,first:null,second:{side:1}}],
  bars:Object.fromEntries(Array.from({length:11},(_,i)=>[360+i*60,[100,100,100,100,1]]))});
test('default replay counts crossings and v10 requires an explicit historical switch',()=>{
  const events=[{decision:15000,close:15600,bps:-200},{decision:15900,close:16500,bps:10}];
  const inputs=['earlier','later'];
  assert.deepEqual(replayArgs(inputs),{riskVersion:'v11',inputs});
  const historical=replayArgs(['--v10',...inputs]);
  assert.deepEqual(historical,{riskVersion:'v10',inputs});
  const current=summary(events);
  assert.equal(current.fourHourAlerts,1);
  assert.equal(current.dailyAlerts,1);
  assert.equal(current.trades,2);
  assert.equal(summary(events,historical.riskVersion).trades,1);
});
test('use a new observation after a skip and never double count', () => {
  const input=data();
  assert.equal(simulate(input,{rule:'baseline'}).length,0);
  const events=simulate(input);
  assert.equal(events[0].bps,-10);
  assert.equal(summary(events).second,1);
  input.rows[0].first={side:-1};
  assert.equal(simulate(input).length,1);
  assert.equal(simulate(input)[0].side,-1);
});
test('stop at worse open and skip incomplete paths', () => {
  const input=data();
  input.bars[720]=[98,98,97,98,2];
  const [event]=simulate(input);
  assert.equal(event.close,780);
  assert.ok(event.bps < -209);
  delete input.bars[780];
  assert.equal(summary(simulate(input)).meanBp,null);
});

import { paired } from '../research/uncertainty.mjs';
test('block comparison excludes unmatched quarters', () => {
  const before=[0,900,18000].map(q=>({q,bps:-5,side:-1}));
  const after=[...before.map(x=>({...x,bps:-3})),{q:30000,bps:100,side:1}];
  assert.deepEqual(paired(before,after),{count:3,changes:0,blocks:2,delta:2,interval:[2,2]});
});

import { passive } from '../research/passive.mjs';
test('an intrabar touch does not imply a fill at a sampled close', () => {
  const input=data();
  input.rows[0].first={side:1};
  input.bars[360]=[100,100,99.8,100,1];
  assert.equal(passive(input,'extreme').length,1);
  assert.equal(passive(input,'minute').length,0);
  assert.equal(passive(input,'last').length,0);
});

import {compare} from '../research/compare.mjs';
test('combined comparisons reject double counts and preserve the recovery rung across files',()=>{
  function segment(q) {
    const first={side:1,baseline:1};
    const bars=Object.fromEntries(Object.entries(data().bars).map(([t,v])=>[Number(t)+q,v]));
    return {bars, rows:[{q,first}]};
  }
  assert.throws(()=>compare([segment(0),segment(0)]));
  assert.equal(compare([segment(0),segment(1800)]).revised.net,-.30);
});
