import test from 'node:test';
import assert from 'node:assert/strict';
import { features } from '../lib/features.mjs';
const rows = Array.from({length: 65}, (_,i) => [i*60,i<60 ? 1 : 2]);
const input = {boundary: 3900, closes: rows.map(([t]) => [t,10]), volumes: rows};
test('current candles are excluded and the trailing median excludes the latest block', () => {
  const expected = {rv:2, sigma:.00012, spot:10};
  assert.deepEqual(features(input), expected);
  assert.deepEqual(features({...input, closes:[...input.closes,[3900,999]]}), expected);
});
test('do not substitute zeroes or reuse duplicate minutes', () => {
  assert.equal(features({...input, volumes:rows.slice(1)}), null);
  assert.equal(features({...input, volumes:[...rows, rows[0]]}), null);
  assert.equal(features({...input, volumes:rows.map(([t])=>[t,0])}), null);
});
