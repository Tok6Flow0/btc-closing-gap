import { consensus } from './consensus.mjs';

// Normal CDF via the five-term A&S 26.2.17 approximation.
function normal(z) {
  if (!z) return .5;
  const t = 1 / (1 + .2316419 * Math.abs(z));
  const tail = Math.exp(-z*z/2) / Math.sqrt(2*Math.PI) * t *
    (.319381530 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - tail : tail;
}

// This is a conditional direction hypothesis, not a return forecast.
// The half-minute adjustment approximates the final averaging window.
export function signal({k, p, spot, strike, sigma, rv, minutes}) {
  const base = consensus(k, p);
  if (!base || ![spot, strike, sigma, rv, minutes].every(Number.isFinite) ||
      spot <= 0 || strike <= 0 || sigma < .00012 || rv < 0 || minutes <= 0 || minutes > 10) return null;
  const fair = normal(Math.log(spot / strike) / (sigma * Math.sqrt(Math.max(.5, minutes - .5))));
  const gap = fair - base.crowd;
  const shift = rv >= 1.5 && Math.abs(gap) >= .05;
  return { ...base, fair, gap, baseline: base.side,
    side: shift ? Math.sign(gap) : base.side, reason: shift ? 'volume-gap' : base.reason };
}
