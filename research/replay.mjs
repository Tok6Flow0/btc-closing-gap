import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { midpoint } from '../lib/consensus.mjs';
import { features } from '../lib/features.mjs';
import { signal } from '../lib/signal.mjs';
import { economics } from '../lib/economics.mjs';
import { replayRisk } from '../lib/risk.mjs';

export function prepare(dir, venue='okx') {
  const read = file => JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'));
  const ka=read('kalshi'), pm=read('poly'), cash=read('coinbase'), volume=read('okx'), bars=read(venue);
  const rows = [];
  for (const [q,strike] of Object.values(read('contracts')).sort((a,b)=>a[0]-b[0])) {
    function observe(t) {
      const [bid,ask] = ka[q]?.[t] ?? [];
      const k=midpoint(bid,ask), p=pm[q]?.[t];
      const window = (source, count, index) => Array.from({length:count}, (_,i) => {
        const start = t - (i+1)*60;
        return [start, source[start]?.[index]];
      });
      const stats = features({boundary:t,closes:window(cash,24,3),volumes:window(volume,65,4)});
      if (!stats) return null;
      const result = signal({k,p,strike,...stats,minutes:(q+900-t)/60});
      return result && {...result,rv:stats.rv};
    }
    rows.push({q,first:observe(q+300),second:observe(q+600)});
  }
  return {rows,bars};
}

export function simulate({rows,bars}, {rule='revised',lag=60,frictionBps=0}={}) {
  const events=[];
  if (![0,60,120].includes(lag)) throw new RangeError('Exit lag');
  for (const {q,first,second} of rows) {
    const end=q+900+lag;
    let complete=true;
    for(let t=q+360;t<=end;t+=60) {
      const bar=bars[t];
      if (!bar || bar.length<5 || !bar.slice(0,5).every(x=>Number.isFinite(x)&&x>0)) complete=false;
    }
    if (!complete) continue;
    const chosen=first || (rule==='revised' && second);
    if (!chosen) continue;
    const side=rule==='baseline' ? chosen.baseline : rule==='follow' ? chosen.direction : chosen.side;
    const start=q+(first?360:660), entry=bars[start][0];
    let close=end, exit=bars[end][0];
    const stop=entry*(1+side*.00025)*(1-side*.005);
    for (let t=start;t<end;t+=60) {
      const [open,high,low]=bars[t];
      if (side*(side===1 ? low-stop : high-stop)<=0) {
        exit=side*(open-stop)<0 ? open : stop;
        close=t+60;
        break;
      }
    }
    const cost=economics({side,entry,exit,entryBps:5,exitBps:5,frictionBps});
    // Historical v10 eligibility was anchored to the primary slot for both looks.
    events.push({q,decision:q+300,close,bps:cost.net,second:!first,side});
  }
  return events;
}

export function summary(events, riskVersion='v11') {
  const path = replayRisk(events,100,riskVersion);
  return { riskVersion, windows:events.length, second:events.filter(x=>x.second).length,
    fourHourAlerts:path.alerts.filter(x=>x.period==='fourHour').length,
    dailyAlerts:path.alerts.filter(x=>x.period==='daily').length,
    meanBp:events.length ? Number((events.reduce((s,x)=>s+x.bps,0)/events.length).toFixed(3)): null,
    trades:path.count, net:Number(path.net.toFixed(2)) };
}

export function replayArgs(args) {
  const historical=args[0]==='--v10';
  return {riskVersion:historical?'v10':'v11', inputs:historical?args.slice(1):args};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {riskVersion,inputs}=replayArgs(process.argv.slice(2));
  const data=prepare(...inputs);
  for (const rule of ['follow','baseline','overlay','revised']) {
    for (const [lag,frictionBps] of [[60,0],[0,0],[120,0],[60,2]])
      console.log(rule, lag, frictionBps, summary(simulate(data,{rule,lag,frictionBps}),riskVersion));
  }
}
