import {readFileSync,writeFileSync} from 'node:fs';import {doc} from './scripts/dart-doc.mjs';
const D=JSON.parse(readFileSync('out.json')),A=[...new Map(Object.values(D).flatMap(d=>d.i).map(x=>[x[4],x])).values()],R={};let k=0,err={};const t0=Date.now();
await Promise.all(Array.from({length:10},async()=>{while(k<A.length&&Date.now()-t0<11*60e3){const x=A[k++];try{R[x[4]]=(await doc(process.env.DART_API_KEY,x[4])).slice(0,60).map(r=>r.slice(0,12).map(c=>c.slice(0,200)))}catch(e){err[e.message]=(err[e.message]||0)+1}}}));
console.log('DOCS',A.length,Object.keys(R).length,Math.round((Date.now()-t0)/1000)+'s',JSON.stringify(err));
writeFileSync('docs.json',JSON.stringify({D,R}));
