// 종목마다 최근 가장 부각된 테마를 골라 data/stock-theme.json 형태로 출력합니다. 배포할 때마다 새로 계산합니다.
//   node scripts/stock-theme.mjs [자료 폴더=data]
// 근거는 두 가지입니다. ① 최근 120거래일 재료 제목에 테마 낱말(theme-map.json의 kw)이 나온 날 ② 마감 리뷰에서 그 테마로 묶인 날.
// 새로운 날일수록 크게 치고(20거래일마다 절반), 특징주·급등처럼 주가가 움직인 제목은 두 배, '희토류株 강세'처럼 테마를 짚어 준 기사는 여섯 배로 칩니다.
import {readFile} from 'node:fs/promises';
const DIR=process.argv[2]||'data',API='https://market-note-ls-api.kby0991.workers.dev/api/stock-themes',SITE='https://codingzoaa.github.io';
const HALF=20,WINDOW=120,MIN=.25,MIN_OTHER=.8,ONE_OTHER=2.5,OWN=1.6,REVIEW=2,KEEP=5;
const load=f=>readFile(`${DIR}/${f}.json`,'utf8').then(JSON.parse);
const [TM,H,N,V,P]=await Promise.all([load('theme-map'),load('catalyst-history'),load('news-history').catch(()=>null),load('theme-days').catch(()=>null),load('kind-products').catch(()=>null)]);
const LS=(await fetch(API,{headers:{Origin:SITE},signal:AbortSignal.timeout(40000)}).then(r=>{if(!r.ok)throw new Error('stock-themes '+r.status);return r.json()})).map||{};
// 영문·숫자로만 된 낱말은 다른 낱말의 일부(BUSINESS 속 ESS)로 잡히지 않게 앞뒤를 봅니다.
const word=k=>{const e=k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return/^[\x20-\x7e]+$/.test(k)?`(?<![A-Za-z0-9])${e}(?![A-Za-z0-9])`:e};
const HOT=/특징주|급등|상한가|강세|신고가|훈풍|들썩|수혜|上/;
// '희토류 관련주', '희토류株', '희토류 부각'처럼 시장이 그 종목을 그 테마로 묶어 본 말. 이런 말이 있는 제목은 그 테마로만 셉니다('美 반도체 규제에 희토류株 강세'는 희토류).
const LABEL='\\s?(?:관련 ?주|테마주|수혜주|대장주|株|주(?![가-힣])|부각)';
const themes=[...TM.themes];
const days=[...new Set([...Object.keys(H.days),...Object.keys(N?.days||{})])].sort().slice(-WINDOW),age=new Map(days.map((d,i)=>[d,days.length-1-i])),decay=d=>.5**((age.get(d)??WINDOW)/HALF);
const near=d=>days.findLast(x=>x<=d);
const name={},hit={},add=(s,t,d,w,h,b)=>{const m=((hit[s]??={})[t]??={}),o=m[d];if(!o||w>o.w)m[d]={w,h,b}};
const byName=new Map();
const items=days.flatMap(d=>[...(H.days[d]?.i||[]).map(x=>({d,s:x[0],n:x[1],h:x[2]})),...(N?.days?.[d]||[]).map(x=>({d,s:x[0],n:N.names[x[0]],h:x[1]}))]);
for(const x of items){name[x.s]=x.n;byName.set(x.n,x.s)}
// 제목에 나온 다른 회사 이름의 일부(LS전선의 전선, 효성중공업의 중공업)는 테마 낱말로 세지 않습니다.
const FIRMS=[...new Set(['LS전선','LS일렉트릭','한화에어로스페이스',...byName.keys()])].filter(n=>n.length>2&&TM.themes.some(t=>(t.kw||[]).some(k=>k!==n&&n.includes(k)))).sort((a,b)=>b.length-a.length);
const strip=(h,own)=>{h=h.split(own).join(' ');for(const n of FIRMS)if(h.includes(n))h=h.split(n).join(' ');return h};
// 신규 상장(ipo)은 제목이 아니라 거래소 상장일로 화면에서 고르므로 뺍니다.
const rules=themes.filter(t=>!t.ipo).map(t=>({t,re:new RegExp((t.kw||[]).map(word).join('|')||'(?!)'),lb:new RegExp(`(?:${(t.kw||[]).map(word).join('|')||'(?!)'})${LABEL}`),br:(t.dyn||[]).map(([n,r])=>[n,new RegExp(r)])}));
for(const x of items){
 // 여러 회사를 묶은 제목은 그 회사 이름이 있을 때만 셉니다.
 if(/ 外$|TOP's Pick/.test(x.h)&&!x.h.includes(x.n))continue;
 // '희토류株 급등…유니온머티리얼 ‘上’·소마젠도 강세'처럼 그날 오른 종목을 한데 모은 기사는, 덧붙인 종목(○○도 강세)이나 이름이 없는 종목의 테마로 세지 않습니다.
 if(/짚어보기/.test(x.h)&&(!x.h.includes(x.n)||x.h.includes(x.n+'도 ')))continue;
 const h=strip(x.h,x.n).replace(/유가증권|국방수권법|유통주식|유통 ?계약|유통사|유통망|\S+펀드|\d+개 품목|최대주주 변경.{0,3}수반/g,' '),w=decay(x.d)*(HOT.test(h)?2:1),lab=rules.filter(r=>r.lb.test(h));
 for(const{t,re,br}of lab.length?lab:rules){if(!re.test(h))continue;add(x.s,t.n,x.d,lab.length?w*3:w,x.h,br.find(([,r])=>r.test(h))?.[0])}
}
// 마감 리뷰: 합쳐 둔 날수만 있으므로 마지막 날에 몰아서 셉니다.
const review={};
const rv=(t,m)=>{for(const[n,[c,last]]of Object.entries(m)){const s=byName.get(n);if(s)(review[s]??={})[t]={c,last}}};
for(const[t,m]of Object.entries(V?.map||{}))rv(t,m);
// 리뷰에 나왔는데 테마맵에 맞는 테마가 없던 섹터는 새 테마로 만듭니다(theme-days.mjs가 3종목 이상일 때만 넘겨주고, 최근 30거래일 안에 나온 것만 씁니다).
const auto=Object.entries(V?.extra||{}).filter(([n])=>!themes.some(t=>t.n===n)).map(([n,m])=>{rv(n,m);return{n,last:Object.values(m).map(v=>v[1]).sort().at(-1)}}).filter(t=>age.get(near(t.last))<30);
const map={};
for(const s of new Set([...Object.keys(hit),...Object.keys(review)])){
 const ls=new Set(themes.filter(t=>t.ls.some(x=>(LS[s]||[]).includes(x))||(t.br||[]).some(b=>b.st.some(x=>x[0]===s))).map(t=>t.n)),z={};
 for(const[t,m]of Object.entries(hit[s]||{})){const D=Object.keys(m).sort(),last=D.at(-1),top=D.reduce((a,d)=>m[d].w>=m[a].w?d:a);z[t]={v:D.reduce((a,d)=>a+m[d].w,0),n:D.length,last,h:m[top].h,b:m[last].b}}
 for(const[t,{c,last}]of Object.entries(review[s]||{})){const o=z[t]??={v:0,n:0,last};o.v+=REVIEW*c**.7*decay(near(last));o.n=Math.max(o.n,c);if(last>o.last)o.last=last}
 // 원래 속한 테마를 조금 우대하고, 속하지 않은 테마는 하루짜리 제목 하나로는 잡지 않습니다(NAVER 재료에 나온 저축은행 같은 우연을 거릅니다).
 const own=t=>ls.has(t)?OWN:1,L=Object.entries(z).filter(([t,o])=>ls.size&&!ls.has(t)?o.v>=(o.n<2?ONE_OTHER:MIN_OTHER):o.v>=MIN).sort((a,b)=>b[1].v*own(b[0])-a[1].v*own(a[0])).slice(0,KEEP);
 if(L.length)map[s]=[name[s],...L.map(([t,o],i)=>[t,+o.v.toFixed(2),o.n,o.last,...(o.b||!i&&o.h?[o.b||'']:[]),...(!i&&o.h?[o.h.slice(0,90)]:[])])];
}
// 재료는 있는데 어느 테마에도 안 걸린 종목은 주요제품(KIND)으로 한 테마만 잡아 둡니다. 부각된 기록은 아니라 점수는 0입니다.
const VAGUE=new Set(['부동산·리츠','정유·가스','유통·편의점','희토류·비철금속','LNG·강관','전력설비·전선','건설·재건','조선','여름','엔터·콘텐츠','지주사','창투사','증권']);let byProduct=0;
for(const s of Object.keys(name)){if(map[s]||themes.some(t=>t.ls.some(x=>(LS[s]||[]).includes(x))))continue;const p=P?.map?.[s];if(!p)continue;
 // 차량용 보안 회사처럼 쓰이는 곳과 하는 일이 다르면, 하는 일(보안 솔루션)을 먼저 봅니다.
 const c=/보안 ?(?:솔루션|소프트웨어|시스템)/.test(p)?['사이버보안']:rules.filter(r=>!r.t.dyn&&!VAGUE.has(r.t.n)).map(({t})=>[t.n,(t.kw||[]).filter(k=>new RegExp(word(k)).test(p)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1])[0];if(c){map[s]=[name[s],[c[0],0,0,'']];byProduct++}}
const listed=t=>Object.values(map).filter(v=>v[1][0]===t).length,shown=auto.filter(t=>listed(t.n)>=3),drop=Object.keys(V?.extra||{}).filter(n=>!shown.some(t=>t.n===n));
for(const t of drop)for(const s of Object.keys(map)){map[s]=map[s].filter((x,i)=>!i||x[0]!==t);if(map[s].length<2)delete map[s]}
const n=Object.keys(map).length;
if(n<500)throw new Error('부각 테마를 잡은 종목이 너무 적습니다: '+n);
console.error('stocks',n,'by product',byProduct,'auto themes',shown.map(t=>t.n).join(','),'no theme',Object.keys(name).filter(s=>!map[s]&&!LS[s]).length);
process.stdout.write(JSON.stringify({from:days[0],to:days.at(-1),days:days.length,auto:shown.map(t=>t.n),map}).replace(/\],"(\w{6})":/g,'],\n"$1":')+'\n');
