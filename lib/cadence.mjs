// All internal clock values are UTC seconds. The caller pins slot once.
export function entryWindow(slot, now, cutoff) {
  if (![slot, now, cutoff].every(Number.isFinite) || slot % 300 !== 0) return null;
  const quarter = Math.floor(slot / 900) * 900;
  const phase = slot - quarter;
  const end = quarter + 900;
  // The second look has a shorter deadline to leave time to cancel.
  const until = slot + (phase === 300 ? 240 : 120);
  if (![300,600].includes(phase) || now < slot || now >= until || end > cutoff) return null;
  return {quarter, end, phase, until};
}

export function freshness(window, now, sourceTimes, contractEnd) {
  if (!window || contractEnd !== window.end || sourceTimes.length < 5 ||
      !Number.isFinite(now) || now < window.quarter + window.phase ||
      !sourceTimes.every(t => Number.isFinite(t) && t <= now && t > now - 30)) return null;
  const deadline = Math.min(window.until, Math.min(...sourceTimes) + 30);
  return now < deadline ? deadline : null;
}

// Convert a restriction expiry into a clock slot without polling during sleep.
// No second look is allowed when the primary slot was risk-blocked.
export function resumeAt(expiry, cutoff) {
  return Math.min(cutoff, 300 + 900 * Math.ceil((expiry - 300) / 900));
}
