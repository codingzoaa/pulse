// 날짜별 재료(/api/catalysts)와 테마 강세 이유(/api/theme-why)를 한 파일로 모아 data/catalyst-history.json 형태로 출력합니다.
// FROM은 서버가 재료를 모으기 시작한 날입니다. 그 앞의 뉴스는 data/news-history.json에 따로 있습니다.
// 배포할 때마다 사이트에 올라가 있는 파일에 새 날짜를 더합니다. 화면용 파일에는 최근 120거래일만 두고, 그보다 오래된 날짜는 지우지 않고 보관 파일로 옮깁니다.
//   node scripts/catalyst-history.mjs <보관 파일을 쓸 경로>
import {readFile,writeFile} from 'node:fs/promises';
const API='https://market-note-ls-api.kby0991.workers.dev/api/',SITE='https://codingzoaa.github.io',FROM='2026-11-27',KEEP=120,REFRESH=3;
const get=async(u,h={})=>{const r=await fetch(u,{headers:h,signal:AbortSignal.timeout(40000)});if(!r.ok)throw new Error(r.status+' '+u);return r.json()};
const api=p=>get(API+p,{Origin:SITE}).catch(async()=>{await new Promise(r=>setTimeout(r,3000));return get(API+p,{Origin:SITE})});
// 사이트에 올라가 있는 파일이 쌓아 온 원본입니다. 못 받으면 날짜가 빠진 채 덮어쓰게 되므로 멈춥니다(404는 아직 없는 파일).
const live_=async f=>{for(let i=0;;i++){try{const r=await fetch(`${SITE}/pulse/data/${f}.json?t=${Date.now()}`,{signal:AbortSignal.timeout(40000)});if(r.status===404)return null;if(!r.ok)throw new Error(f+' '+r.status);return await r.json()}catch(e){if(i>2)throw e;await new Promise(r=>setTimeout(r,4000))}}};
const repo=f=>readFile(new URL(`../data/${f}.json`,import.meta.url),'utf8').then(JSON.parse).catch(()=>null);
const old=await Promise.all([repo('catalyst-history'),live_('catalyst-history')]),arc=(await Promise.all([repo('catalyst-archive'),live_('catalyst-archive')])).map(o=>o&&o.days||{});
// FROM 앞에는 예전에 모은 전자공시만 있었고 지금은 쓰지 않으므로, 사이트에 남아 있어도 버립니다.
const [saved,live]=old.map(o=>o&&o.days||{}),days=Object.fromEntries(Object.entries({...saved,...live}).filter(([d])=>d>=FROM));
// 저장소 사본의 재료가 더 많은 날은 그쪽을 씁니다(빠져 있던 기사를 다시 골라 채워 넣은 날).
for(const[d,v]of Object.entries(saved))if(days[d]&&v.i.length>days[d].i.length)days[d]={i:v.i,w:Object.keys(days[d].w||{}).length?days[d].w:v.w};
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
// 120거래일 밖으로 밀려난 날짜는 보관 파일에 이어 붙입니다.
const past={...arc[0],...arc[1],...Object.fromEntries(Object.entries(days).filter(([d])=>d<keep[0]))},json=D=>'{"days":{\n'+Object.keys(D).sort().map(d=>JSON.stringify(d)+':'+JSON.stringify(D[d])).join(',\n')+'\n}}\n';
if(process.argv[2])await writeFile(process.argv[2],json(past));
console.error('archive',Object.keys(past).length);
console.error('history',keep.length,keep[0],keep.at(-1),'failed',failed);
process.stdout.write(json(Object.fromEntries(keep.map(d=>[d,days[d]]))));
