import {pathToFileURL} from 'node:url';
import {replayRisk} from '../lib/risk.mjs';
import {replayAdaptive} from './adaptive.mjs';
import {prepare} from './replay.mjs';

// Compare the same paths with a constant notional and the published ladder.
// Fee sensitivity holds prices and trade selection fixed at equal notional.
export function sizing(events, base=100) {
  if (!events.length) return null;
  const path = replayRisk(events, base, 'v11');
  let raw=0, friction=0, turnover=0, flat=0, ladderFees=0, capCount=0, wins=0;
  for (const [i, event] of events.entries()) {
    const {rung} = path.settled[i];
    const {bps, raw:gross, fees, frictionBps, turnover:ratio} = event;
    if (![gross,fees,frictionBps,ratio].every(Number.isFinite) ||
        fees<0 || frictionBps<0 || ratio<=1 ||
        Math.abs(gross-fees-frictionBps-bps)>1e-8) throw new RangeError('Invalid trade costs');
    raw+=gross;
    friction+=frictionBps;
    turnover+=ratio;
    wins+=Number(bps>0);
    flat+=base*bps/10000;
    ladderFees+=base*rung*fees/10000;
    capCount+=Number(rung===5);
  }
  return {count:events.length, wins, meanGrossBp:raw/events.length,
    meanNetBp:flat*10000/(base*events.length), breakEvenFeeBpPerFill:(raw-friction)/turnover,
    flatNet:flat, ladderNet:path.net, ladderFees, capCount};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dirs = process.argv.slice(2);
  if (!dirs.length) throw new Error('Supply one or more chronological market directories');
  const {series} = replayAdaptive(dirs.map(dir=>prepare(dir,'okx')));
  for (const [rule,events] of Object.entries(series)) {
    console.log(JSON.stringify({rule, ...sizing(events)}));
  }
}
