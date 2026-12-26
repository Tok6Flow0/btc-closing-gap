// A minute row is [bar start in UTC seconds, observed value]. Walk backwards
// from the decision minute, excluding the candle still being formed.
function completed(rows, boundary, count) {
  if (!Number.isInteger(boundary) || boundary % 60 !== 0) return null;
  const data = new Map();
  for (const [time, value] of rows) {
    if (time >= boundary || time < boundary - count * 60) continue;
    if (data.has(time) || !Number.isFinite(value)) return null;
    data.set(time, value);
  }
  const result = Array.from({length: count}, (_, i) => data.get(boundary - 60 * (count - i)));
  return result.every(Number.isFinite) ? result : null;
}

export function features({ closes, volumes, boundary }) {
  const spot = completed(closes, boundary, 24);
  const tape = completed(volumes, boundary, 65);
  if (!spot || !tape || spot.some(x => x <= 0) || tape.some(x => x < 0)) return null;
  const blocks = Array.from({length: 13}, (_, i) =>
    tape.slice(5 * i, 5 * i + 5).reduce((a, b) => a + b, 0));
  const latest = blocks.pop();
  blocks.sort((a, b) => a - b);
  const typical = (blocks[5] + blocks[6]) / 2;
  if (!(typical > 0)) return null;
  const returns = spot.slice(1).map((price, i) => Math.log(price / spot[i]));
  const mean = returns.reduce((a, b) => a + b) / returns.length;
  const variance = returns.reduce((a, b) => a + (b - mean) ** 2, 0) / (returns.length - 1);
  const sigma = Math.max(.00012, Math.sqrt(variance));
  const rv = latest / typical;
  return [sigma,rv].every(Number.isFinite) ? { sigma, rv, spot: spot.at(-1) } : null;
}
