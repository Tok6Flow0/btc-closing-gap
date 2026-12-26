import test from 'node:test';
import assert from 'node:assert/strict';
import { replayRisk } from '../lib/risk.mjs';
const row = (decision,bps) => ({decision,close:decision+600,bps});
test('two losses do not pause, partial recovery holds, full recovery resets', () => {
  const a = replayRisk([-10,-5,-5,-2,2,10,1].map((z,i)=>row(i*900,z)));
  assert.deepEqual(a.settled.map(x=>x.rung),[1,2,4,5,5,5,1]);
  assert.equal(a.pause,0);
});
test('both stops and the 24-hour repeat rule survive the second look', () => {
  const a = row(12000,-150);
  assert.equal(replayRisk([a]).pause,27000);
  assert.equal(replayRisk([a,row(13300,20),row(27000,-75)]).pause,99000);
  assert.equal(replayRisk([row(14800,-195)]).pause,100800);
  assert.throws(()=>replayRisk([a,a]));
});
