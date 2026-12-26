import test from 'node:test';
import assert from 'node:assert/strict';
import { economics } from '../lib/economics.mjs';
test('break-even includes exit notional, funding and friction in either direction', () => {
  for (const side of [1,-1]) for (const entryBps of [2,5]) {
    const trade = {entry:100, exit:98, entryBps, exitBps:5, side, fundingBps:-1, frictionBps:.5};
    const {fees,breakEven} = economics(trade);
    assert.equal(fees,entryBps+4.9);
    assert.ok(Math.abs(economics({...trade, exit:breakEven}).net)<1e-9);
    assert.ok((breakEven-100)*side > 0);
  }
});
test('avoid reporting missing prices as zero', () => {
  assert.throws(()=>economics({side:1, entry:100, exit:null, entryBps:2, exitBps:5}));
});
