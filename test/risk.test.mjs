import test from 'node:test';
import assert from 'node:assert/strict';
import { replayRisk } from '../lib/risk.mjs';
const row = (decision,bps) => ({decision,close:decision+600,bps});
test('two losses do not pause, partial recovery holds, full recovery resets', () => {
  const a = replayRisk([-10,-5,-5,-2,2,10,1].map((z,i)=>row(i*900,z)));
  assert.deepEqual(a.settled.map(x=>x.rung),[1,2,4,5,5,5,1]);
  assert.equal(a.pause,0);
});
test('v11 reports each crossing once and continues recording losses and recovery',()=>{
  const path=replayRisk([-150,-25,-10,20,-20,100].map((bps,i)=>row(15000+i*900,bps)));
  assert.deepEqual(path.settled.map(x=>x.rung),[1,2,4,5,5,5]);
  assert.equal(path.pause,0);
  assert.deepEqual(path.alerts.map(x=>[x.close,x.period]),[
    [15600,'fourHour'], [16500,'daily'], [19200,'fourHour'], [19200,'daily']
  ]);
  assert.equal(path.rung,1);
  assert.equal(path.debt,0);
});
test('four-hour expiry and Barbados midnight reset only their respective alert windows',()=>{
  const path=replayRisk([row(12900,-200),row(13800,-100),row(28200,-50)]);
  assert.deepEqual(path.alerts.map(x=>[x.close,x.period]),[
    [13500,'fourHour'],[13500,'daily'],[14400,'daily'],[28800,'fourHour']
  ]);
  assert.equal(path.debt,6);
  assert.equal(path.rung,5);
  assert.equal(path.pause,0);
});
test('exact scaled thresholds alert without skipping the next trade',()=>{
  const path=replayRisk([row(15000,-150),row(15900,-22.5),row(16800,10)],800);
  assert.deepEqual(path.alerts.map(x=>x.limit),[12,15.6]);
  assert.equal(path.count,3);
  assert.equal(path.debt,12.4);
  assert.equal(path.rung,4);
});
test('v10 research retains the original pauses and 24-hour repeat rule', () => {
  const a = row(12000,-150);
  const legacy=events=>replayRisk(events,100,'v10');
  assert.equal(legacy([a]).pause,27000);
  assert.equal(legacy([a,row(13300,20),row(27000,-75)]).pause,99000);
  assert.equal(legacy([row(14800,-195)]).pause,100800);
  assert.throws(()=>legacy([a,a]));
  assert.throws(()=>replayRisk([a,a]));
  assert.throws(()=>replayRisk([a],100,'unknown'));
});
