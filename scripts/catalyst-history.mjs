// 날짜별 재료(/api/catalysts)와 테마 강세 이유(/api/theme-why)를 한 파일로 모아 data/catalyst-history.json 형태로 출력합니다.
// FROM 앞의 날짜는 scripts/dart-backfill.mjs로 한 번 받아 저장해 둔 전자공시 요약이고, 다섯 번째 값은 접수번호입니다.
// 배포할 때마다 사이트에 올라가 있는 파일에 새 날짜를 더하고, 최근 120거래일만 남깁니다.
import {readFile} from 'node:fs/promises';
const API='https://market-note-ls-api.kby0991.workers.dev/api/',SITE='https://codingzoaa.github.io',FROM='2026-11-27',KEEP=120,REFRESH=3;
const get=async(u,h={})=>{const r=await fetch(u,{headers:h,signal:AbortSignal.timeout(40000)});if(!r.ok)throw new Error(r.status+' '+u);return r.json()};
const api=p=>get(API+p,{Origin:SITE}).catch(async()=>{await new Promise(r=>setTimeout(r,3000));return get(API+p,{Origin:SITE})});
const old=await Promise.all([readFile(new URL('../data/catalyst-history.json',import.meta.url),'utf8').then(JSON.parse).catch(()=>null),get(SITE+'/pulse/data/catalyst-history.json?t='+Date.now()).catch(()=>null)]);
// FROM 앞의 날짜는 저장소 파일이 원본이라, 사이트에 올라간 옛 내용으로 덮이지 않게 합니다.
const [saved,live]=old.map(o=>o&&o.days||{}),days={...saved,...live,...Object.fromEntries(Object.entries(saved).filter(([d])=>d<FROM))};
const today=new Date(Date.now()+9*36e5).toISOString().slice(0,10),want=[];
for(let t=new Date(today+'T12:00:00Z');want.length<KEEP;t.setUTCDate(t.getUTCDate()-1)){const d=t.toISOString().slice(0,10),w=t.getUTCDay();if(d<FROM)break;if(w&&w<6)want.push(d)}
let failed=0;
for(const[i,d]of want.entries()){
 if(days[d]&&i>=REFRESH)continue;
 try{
  const c=await api('catalysts?date='+d),items=(c.items||[]).map(x=>[x.s,x.name,x.h,x.n||1]);
  const y=await api('theme-why?date='+d).catch(()=>null),why=Object.fromEntries(Object.entries(y&&y.themes||{}).filter(([,v])=>v&&v.why).map(([k,v])=>[k,v.why]));
  if(items.length&&items.length>=(days[d]?.i.length||0)*.5)days[d]={i:items,w:Object.keys(why).length?why:days[d]?.w||{}};
 }catch(e){failed++;console.error(d,e.message)}
}
const keep=Object.keys(days).sort().slice(-KEEP);
if(keep.length<15)throw new Error('재료 기록이 너무 적습니다: '+keep.length);
console.error('history',keep.length,keep[0],keep.at(-1),'failed',failed);
process.stdout.write('{"news":'+JSON.stringify(FROM)+',"days":{\n'+keep.map(d=>JSON.stringify(d)+':'+JSON.stringify(days[d])).join(',\n')+'\n}}\n');
