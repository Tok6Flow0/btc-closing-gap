// All prices are probabilities of Up on the same 15-minute contract.
export function consensus(k, p) {
  if (![k, p].every(x => Number.isFinite(x) && x > 0 && x < 1)) return null;
  const crowd = (k + p) / 2;
  // Price ticks are coarser than floating point roundoff.
  if (Math.abs(crowd - 0.5) < 1e-12) return null;
  const strong = Math.min(k, p) >= 0.70 || Math.max(k, p) <= 0.30;
  const direction = Math.sign(crowd - 0.5);
  return { crowd, direction, side: strong ? direction : -direction,
    reason: strong ? 'follow' : 'fade' };
}

export function midpoint(bid, ask) {
  return Number.isFinite(bid) && Number.isFinite(ask) &&
    bid > 0 && ask < 1 && ask > bid && ask - bid <= 0.05 + 1e-12
    ? (bid + ask) / 2 : null;
}
