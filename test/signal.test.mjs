import test from 'node:test';
import assert from 'node:assert/strict';
import { signal } from '../lib/signal.mjs';
const q = { k:.8, p:.76, spot:100, strike:100, sigma:.001, rv:1.5, minutes:10 };
test('volume only changes direction on a material spot disagreement', () => {
  assert.equal(signal(q).fair, .5);
  assert.equal(signal(q).side, -1);
  assert.equal(signal({...q, rv:1.499}).side, 1);
  assert.equal(signal({...q, k:.51, p:.53}).reason, 'fade');
  assert.equal(signal({...q, k:.2, p:.24}).side, 1);
  assert.equal(signal({...q, k:.3, p:.7}), null);
});
test('the probability scales with time remaining', () => {
  const spot = 100*Math.exp(.001*Math.sqrt(9.5));
  const first = signal({...q,spot});
  assert.ok(Math.abs(first.fair - .84134475) < 1e-6);
  assert.ok(signal({...q,spot,minutes:5}).fair > first.fair);
  assert.equal(signal({...q, minutes:0}), null);
});
