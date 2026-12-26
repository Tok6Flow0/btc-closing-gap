import test from 'node:test';
import assert from 'node:assert/strict';
import { consensus, midpoint } from '../lib/consensus.mjs';

test('both books must clear the directional threshold', () => {
  assert.equal(consensus(.7, .9).side, 1);
  assert.equal(consensus(.3, .1).side, -1);
  assert.equal(consensus(.69, .9).side, -1);
  assert.equal(consensus(.31, .1).side, 1);
  assert.equal(consensus(.48, .52), null);
});

test('a missing or wide input cannot be interpreted as Down', () => {
  for (const bad of [null, NaN, 0, 1, '0.1', Infinity])
    assert.equal(consensus(bad, .1), null);
  assert.equal(midpoint(.7,.75), .725);
  assert.equal(midpoint(.7,.751), null);
  assert.equal(midpoint(.72,.71), null);
});
