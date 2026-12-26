// Linear contracts only. Both fees use their respective traded notionals.
export function economics({side, entry, exit, entryBps, exitBps, fundingBps = 0, frictionBps = 0}) {
  if (![1,-1].includes(side) || ![entry,exit,entryBps,exitBps,fundingBps,frictionBps].every(Number.isFinite)
      || Math.min(entry,exit) <= 0 || Math.min(entryBps,exitBps,frictionBps) < 0 || exitBps >= 10000)
    throw new RangeError('Invalid linear fill');
  const raw = 10000 * side * (exit / entry - 1);
  const fees = entryBps + exitBps * exit / entry;
  const breakEven = entry * (10000 * side + entryBps + frictionBps - fundingBps)
    / (10000 * side - exitBps);
  return { raw, fees, breakEven, net: raw - fees + fundingBps - frictionBps };
}
