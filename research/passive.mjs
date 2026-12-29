// Counterfactual fill sensitivity only. Candle extrema cannot reconstruct
// the sequence of executable bid/ask observations made by a Paper worker.
import {prepare, summary, replayArgs} from './replay.mjs';
import {economics} from '../lib/economics.mjs';
import {pathToFileURL} from 'node:url';

export function passive({bars,rows}, sample) {
  if (!['extreme','minute','last'].includes(sample)) throw new RangeError('sampling');
  const events=[];
  for (const {q, first} of rows) {
    if (!first) continue;
    const side=first.side;
    const begin=q+360, end=q+960;
    let present=true;
    for (let t=begin;t<=end;t+=60) if (!(bars[t]?.[4]>0)) present=false;
    if (!present) continue;
    const entry=bars[begin][0]*(1-side*.0001);
    let fill=null;
    for(let t=begin;t<q+600;t+=60) {
      if (sample==='last' && t!==q+540) continue;
      const probe=bars[t][sample==='extreme' ? (side>0?2:1) : 3];
      if (side*(entry-probe)>.11) {
        fill=t+(sample==='extreme'?0:60);
        break;
      }
    }
    if (fill===null) continue;
    const stop=entry*(1-side*.005);
    let exit=bars[end][0],close=end;
    for(let t=fill;t<end;t+=60) {
      const [open,high,low]=bars[t];
      if (side*(side===1?low-stop:high-stop)<=0) {
        exit=side*(open-stop)<0?open:stop;
        close=t+60;
        break;
      }
    }
    const {net}=economics({side,entry,exit,entryBps:2,exitBps:5});
    events.push({q,decision:q+300,close,bps:net,side});
  }
  return events;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {riskVersion,inputs}=replayArgs(process.argv.slice(2));
  const data=prepare(...inputs);
  for(const mode of ['extreme','minute','last']) console.log(mode,summary(passive(data,mode),riskVersion));
}
