import {readFileSync} from 'node:fs';import {doc} from './scripts/dart-doc.mjs';
const D=JSON.parse(readFileSync('out.json')),A=Object.values(D).flatMap(d=>d.i),T={};A.forEach(x=>(T[x[5]]??=[]).push(x));
await Promise.all(Object.entries(T).map(async([t,L])=>{for(const i of [.2,.7].map(f=>Math.floor(L.length*f))){const x=L[i];try{const r=await doc(process.env.DART_API_KEY,x[4]);console.log(`SMP ## ${t} | ${x[1]} | ${x[6]} | ${x[4]}\n`+r.slice(0,45).map(c=>'SMP '+c.join(' ¦ ').slice(0,220)).join('\n'))}catch(e){console.log('SMP ERR',t,e.message)}}}));
