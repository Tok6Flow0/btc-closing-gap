// Quotes must already be scoped to the strategy's connected, authorized
// linear BTC perpetuals. Rank only instruments that support the target.
function units(value, step, up) {
  const ratio=value/step;
  const count=up ? Math.ceil(ratio-1e-9) : Math.floor(ratio+1e-9);
  return Number((count*step).toFixed(8));
}

export function rankQuotes(quotes, side, budget, now) {
  if (![1,-1].includes(side) || !Number.isFinite(budget) || budget<100 || budget>4000 ||
      !Number.isFinite(now)) return [];
  const candidates=[];
  for (const {id,bid,ask,ts,m} of quotes) {
    if (!m || m.isInverse !== false || !id) continue;
    const {contractMultiplier:mult, priceIncrement:tick, quantityIncrement:step, minimumQuantity:min}=m;
    if (![bid,ask,ts,mult,tick,step,min].every(x=>Number.isFinite(x) && x>0) ||
        ts>now || now-ts>=30 || ask<bid || tick<1e-8 || step<1e-8) continue;
    const spread=20000*(ask-bid)/(ask+bid);
    if (spread>3) continue;
    const touch=side>0 ? ask : bid;
    const limitPrice=units(touch*(1+side*.00025),tick,side<0);
    if (side*(limitPrice-touch)<0 || Math.abs(limitPrice/touch-1)>.0003) continue;
    const quantity=units(budget/(limitPrice*mult),step,false);
    const notional=quantity*limitPrice*mult;
    if (!Number.isFinite(notional) || quantity<min || notional>budget+1e-8) continue;
    // Round toward the entry to avoid increasing the intended stop distance.
    const stopLossPrice=units(limitPrice*(1-side*.005),tick,side>0);
    if (stopLossPrice<=0 || side*(touch-stopLossPrice)<=0) continue;
    // Round away from the limit to preserve the minimum target distance.
    const takeProfitPrice=units(limitPrice*(1+side*.0025),tick,side>0);
    if (!(takeProfitPrice>0 && side*(takeProfitPrice-limitPrice)>0)) continue;
    candidates.push({takeProfitPrice,id,bid,ask,ts,spread,limitPrice,quantity,stopLossPrice,notional});
  }
  return candidates.sort((a,b)=>a.spread-b.spread || b.ts-a.ts || a.id.localeCompare(b.id));
}
