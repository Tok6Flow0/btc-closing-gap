// Use only completed reference observations. Never train on a current trade,
// an inferred fill or a mark selected by a win, loss or order status.
export function adapt(edge, q, history = []) {
  if (!edge || !Number.isInteger(q) || q % 900 !== 0 ||
      ![1,-1].includes(edge.side) || ![1,-1].includes(edge.direction) ||
      !Array.isArray(history)) throw new RangeError('Invalid decision');
  const marks = new Map();
  for (const row of history) {
    if (!row || !Number.isInteger(row.q) || row.q%900 !== 0 ||
        row.q >= q || row.q < q-86400 || !Number.isFinite(row.value)) continue;
    if (marks.has(row.q)) throw new Error('Duplicate reference quarter');
    marks.set(row.q, row.value);
  }
  const values = [...marks.values()];
  const n = values.length;
  const mean = n ? values.reduce((s,x)=>s+x,0)/n : null;
  const se = n>1 ? Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/((n-1)*n)) : null;
  const switchSide = edge.side !== edge.direction && n >= 8 && mean > .5*se;
  return {...edge, original:edge.side, originalReason:edge.reason, n, mean, se,
    side:switchSide ? edge.direction : edge.side,
    reason:switchSide ? 'recent-crowd' : edge.reason};
}
