// No second order after an accepted limit, even if it was cancelled or
// stopped out. Only a definitive no-order refusal can free the second look.
export function target(window, risk, orders, positions) {
  if (!window || !risk || !Array.isArray(risk.locks) ||
      !Array.isArray(orders) || !Array.isArray(positions)) return null;
  const {quarter,phase}=window;
  const {base,rung,pause}=risk;
  if (!Number.isFinite(base) || base<100 || base>800 || ![1,2,4,5].includes(rung) ||
      !Number.isFinite(pause) || pause>quarter+300) return null;
  for (const value of [risk.dailyDD,risk.drawdown]) {
    if (value==null || value==='' || !Number.isFinite(Number(value)) || Number(value)<0) return null;
  }
  if (Number(risk.dailyDD)>=base*.0195 || Number(risk.drawdown)>=base*.015) return null;
  if (risk.locks.some(([slot,status]) =>
    !(phase===600 && slot===quarter+300 && status==='refused'))) return null;
  for(const p of positions) {
    const opened=Date.parse(p.openedAtUtc)/1000;
    if (p.status!=='closed' || !Number.isFinite(opened) || opened>=quarter) return null;
  }
  for(const o of orders) {
    const at=Date.parse(o.createdAtUtc)/1000;
    if (!Number.isFinite(at) || !['filled','cancelled'].includes(o.status) ||
        (o.kind==='limit' && at>=quarter)) return null;
  }
  return Math.min(4000,base*rung);
}
