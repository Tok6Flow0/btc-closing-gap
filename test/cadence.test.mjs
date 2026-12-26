import test from 'node:test';
import assert from 'node:assert/strict';
import { entryWindow, freshness, resumeAt } from '../lib/cadence.mjs';
test('late checks cannot spill into another slot or the cutoff', () => {
  for (const [slot, end] of [[300,540],[600,720]]) {
    assert.ok(entryWindow(slot, end-.1, 900));
    for (const now of [slot-1, end, end+900]) assert.equal(entryWindow(slot, now, 900), null);
    assert.equal(entryWindow(slot, slot, 899), null);
  }
  assert.equal(entryWindow(900,900,1800), null);
  assert.equal(resumeAt(300,1800),300);
  assert.equal(resumeAt(301,1800),1200);
  assert.equal(resumeAt(1799,1800),1800);
});
test('earliest expiry wins, and future or mismatched clocks fail closed', () => {
  const window = entryWindow(300, 322, 900);
  const check = (t,end=900) => freshness(window,322,[t,322,320,319,320],end);
  assert.equal(check(300),330);
  for (const bad of [292,NaN,323,null]) assert.equal(check(bad),null);
  assert.equal(check(300,1800),null);
});
