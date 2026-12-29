import test from 'node:test';
import assert from 'node:assert/strict';
import {sizing} from '../research/sizing.mjs';

const trade = (i, raw=0, frictionBps=0) => {
  const turnover=2+raw/10000, fees=5*turnover;
  return {decision:i*900+300,close:i*900+960,raw,turnover,fees,
    frictionBps,bps:raw-fees-frictionBps};
};

test('the ladder increases exposure and fees on the identical loss sequence',()=>{
  const x=sizing([0,1,2,3,4].map(i=>trade(i)));
  assert.equal(x.flatNet,-.5);
  assert.ok(Math.abs(x.ladderNet+1.7)<1e-9);
  assert.ok(Math.abs(x.ladderFees-1.7)<1e-9);
  assert.equal(x.capCount,2);
  assert.equal(x.breakEvenFeeBpPerFill,0);
});

test('equal-notional break-even charges actual exit turnover and accounts for friction',()=>{
  const a=trade(0,30,2), b=trade(1,-10,2);
  const x=sizing([a,b]);
  assert.equal(x.wins,1);
  assert.equal(x.breakEvenFeeBpPerFill,16/(a.turnover+b.turnover));
  assert.ok(sizing([b]).breakEvenFeeBpPerFill<0);
  assert.equal(sizing([]),null);
  assert.throws(()=>sizing([{...a,fees:0}]),/Invalid trade costs/);
  assert.throws(()=>sizing([b,a]),/out-of-order/);
});
