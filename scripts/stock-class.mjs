// 모든 상장 종목을 테마맵 기준으로 하나씩 분류해 data/stock-class.json 형태로 출력합니다. 배포할 때마다 새로 계산하므로 새 테마나 이슈가 부각되면 분류도 따라 바뀝니다.
//   node scripts/stock-class.mjs [자료 폴더=data]
// 순서: ① 최근 가장 부각된 테마(stock-theme.json) ② 테마맵에 속한 테마 중 요즘 가장 뜨거운 것 ③ 최근 60거래일 재료로 본 이슈 ④ 최근 정기보고서 실적 ⑤ 업종. 스팩은 따로 묶습니다.
// 우선주는 보통주를 따릅니다. 항목은 [분류, 근거 종류(f 부각·t 테마 소속·i 이슈·e 실적·u 업종·n 신규 상장), 세부, 설명]입니다.
import {readFile} from 'node:fs/promises';
const DIR=process.argv[2]||'data',API='https://market-note-ls-api.kby0991.workers.dev/api/',SITE='https://codingzoaa.github.io';
const load=(f,d)=>readFile(`${DIR}/${f}.json`,'utf8').then(JSON.parse).catch(e=>{if(d!==undefined)return d;throw e});
const api=async p=>{for(let i=0;;i++){try{const r=await fetch(API+p,{headers:{Origin:SITE},signal:AbortSignal.timeout(40000)});if(!r.ok)throw new Error(p+' '+r.status);return await r.json()}catch(e){if(i>=2)throw e}}};
const [TM,F,H,N,P,E]=await Promise.all([load('theme-map'),load('stock-theme'),load('catalyst-history'),load('news-history',{days:{},names:{}}),load('kind-products',{map:{},ipo:{}}),load('earnings',{map:{}})]);
const LS=(await api('stock-themes')).map||{},today=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
// 종목 목록과 업종은 서버의 전 종목 시세에서 읽습니다. 휴장일이거나 장 시작 전이면 비어 있으므로 앞날로 거슬러 올라갑니다.
let S=null;for(let i=0;i<12&&!S;i++){const d=new Date(Date.parse(today)-i*864e5).toISOString().slice(0,10),h=(await api('market-details?date='+d)).details?.heatmap?.stocks;if(h?.length>2000)S=h}
if(!S)throw new Error('전 종목 목록을 받지 못했습니다');
const themes=TM.themes.filter(t=>!t.ipo),ls={},mem={};
for(const t of themes)for(const x of t.ls)(ls[x]??=[]).push(t.n);
for(const[s,L]of Object.entries(LS))mem[s]=new Set(L.flatMap(x=>ls[x]||[]));
for(const t of themes)for(const b of t.br||[])for(const x of b.st)if(Array.isArray(x)&&x[1])(mem[x[0]]??=new Set()).add(t.n);
// 테마의 열기: 그 테마로 부각된 종목들의 점수 합을 소속 종목 수로 눌러, 큰 테마가 늘 이기지 않게 합니다.
const heat={},size={};for(const v of Object.values(F.map))for(const x of v.slice(1))heat[x[0]]=(heat[x[0]]||0)+x[1];
for(const m of Object.values(mem))for(const t of m)size[t]=(size[t]||0)+1;
// 업종이나 계절처럼 넓게 걸리는 테마는 다른 테마가 없을 때만 씁니다.
const WIDE=new Set(['지주사','부동산·리츠','여름','남북경협','백신·진단','치매','탈모 치료','저출산·교육']);
const hot=t=>(heat[t]||0)/Math.sqrt(size[t]||1)*(WIDE.has(t)?.05:1);
const sub=(t,s)=>(TM.themes.find(x=>x.n===t)?.br||[]).find(b=>b.st.some(x=>(Array.isArray(x)?x[0]:x)===s))?.n||'';
// 재료 제목으로 보는 이슈. 위에서부터 먼저 맞는 것을 씁니다.
const ISSUE=[['규제·소송',/과징금|검찰|압수수색|소송|횡령|배임|제재|회계.{0,3}위반|상장폐지|거래정지|리콜|영업정지/],['수주·공급계약',/수주|공급계약|공급 계약|납품|공급한다|계약 체결/],
 ['인수·합병',/인수|합병|M&A|지분 취득|매각/],['증자·자금 조달',/유상증자|무상증자|전환사채|CB 발행|자금 조달/],['투자·증설',/증설|신공장|공장 준공|설비 투자|억 투자|억원 투자|양산/],['신제품·신사업',/출시|신제품|신사업|진출|선보|개발|특허|협약|MOU|맞손|협력/]];
const EARN=/영업익|영업이익|영업손|순이익|실적|흑자|적자|매출/,BAD=/적자|손실|부진|감소|급감|하회|쇼크|↓|하향|둔화|공백/,GOOD=/흑자|최대|증가|급증|개선|상회|호조|서프라이즈|↑|성장|상향|넘어/;
const days=[...new Set([...Object.keys(H.days),...Object.keys(N.days)])].sort().slice(-60).reverse(),news={};
for(const d of days){for(const x of H.days[d]?.i||[])(news[x[0]]??=[]).push([d,x[2],x[1]]);for(const x of N.days[d]||[])(news[x[0]]??=[]).push([d,x[1],N.names[x[0]]])}
const issue=s=>{for(const[d,h,n]of news[s]||[]){const q=h.split(n).join(' ');
  if(EARN.test(q)){const b=BAD.test(q.replace(/흑자/g,'')),g=GOOD.test(q);if(/흑자 ?전환|흑전|흑자 달성/.test(q))return['실적 개선',d,h];if(g!==b)return[g?'실적 개선':'실적 부진',d,h]}
  const k=ISSUE.find(x=>x[1].test(q));if(k)return[k[0],d,h]}return null};
// 실적: 전년 같은 기간과 견준 영업이익. 10% 안쪽으로 움직였으면 '실적 유지'입니다.
const won=v=>(Math.abs(v)>=1e4?(v/1e4).toFixed(1)+'조':Math.abs(v)<10?String(+v.toFixed(1))+'억':Math.round(v).toLocaleString('ko-KR')+'억');
const earn=s=>{const e=E.map[s];if(!e)return null;const[q,,,o,p]=e,h=`${q} 영업이익 ${won(o)}원, 전년 ${won(p)}원`;
  if(p<=0&&o>0)return['실적 개선','흑자 전환',h];if(o<=0)return['적자 기업',p>0?'적자 전환':o>p?'적자 축소':'적자 확대',h];const r=(o/p-1)*100;return[r>=10?'실적 개선':r<=-10?'실적 부진':'실적 유지','',`${h} (${r>0?'+':''}${Math.round(r)}%)`]};
// 재료도 실적도 없는 종목(리츠처럼 정기보고서 양식이 다른 곳)은 업종 이름이 곧 테마인 경우만 그 테마로 봅니다.
const SPAC=/스팩\d*호?$|기업인수목적/,BYSEC=[['부동산·리츠',/^부동산$|리츠/],['반도체',/^반도체 장비·부품$/],['제약·바이오',/^(제약|생물공학)$/],['의료기기',/^의료장비·용품$/],['은행·보험',/^(은행|생명보험|손해보험)$/],['증권',/^증권$/],['조선',/^조선$/],['철강',/^철강$/],['게임',/^게임$/]];
const from=new Date(Date.parse(today)-14*864e5).toISOString().slice(0,10),LABEL={'전자장비와기기':'전자장비·기기','섬유,의류,신발,호화품':'섬유·의류','생명과학도구및서비스':'생명과학 도구·서비스','건강관리장비와용품':'의료장비·용품','건강관리업체및서비스':'의료 서비스','건강관리기술':'의료 기술','디스플레이장비및부품':'디스플레이 장비·부품','컴퓨터와주변기기':'컴퓨터·주변기기','방송과엔터테인먼트':'방송·엔터','게임엔터테인먼트':'게임','상업서비스와공급품':'상업 서비스','가정용기기와용품':'가정용 기기','에너지장비및서비스':'에너지 장비','호텔,레스토랑,레저':'호텔·외식·레저','레저용장비와제품':'레저용품','양방향미디어와서비스':'온라인 플랫폼','식품과기본식료품소매':'식료품 유통','종이와목재':'종이·목재','석유와가스':'석유·가스','우주항공과국방':'항공·방산','반도체와반도체장비':'반도체 장비·부품','항공화물운송과물류':'물류','무역회사와판매업체':'무역·유통','다각화된소비자서비스':'소비자 서비스','인터넷과카탈로그소매':'온라인 쇼핑','백화점과일반상점':'백화점·상점','도로와철도운송':'육상 운송'},SEC={},NAME={},map={},stat={};
for(const x of S){SEC[x.symbol]=LABEL[x.sector]||x.sector||'기타';NAME[x.symbol]=x.name}
const one=s=>{const ip=P.ipo?.[s];if(ip&&ip[1]>=from&&ip[1]<=today)return['신규상장','n','',`${ip[1]} 상장`];
  const f=F.map[s]?.[1];if(f)return f[1]>0?[f[0],'f',f[4]||sub(f[0],s),f[5]||'']:[f[0],'t','','주요제품 기준'];
  const m=[...(mem[s]||[])].sort((a,b)=>hot(b)-hot(a))[0];if(m)return[m,'t',sub(m,s),''];
  if(SPAC.test(NAME[s]))return['스팩','u',SEC[s],''];
  const i=issue(s);if(i)return[i[0],'i',SEC[s],`${i[1]} ${i[2].slice(0,90)}`];
  const e=earn(s);if(e)return[e[0],'e',e[1]||SEC[s],e[2]];
  const k=BYSEC.find(x=>x[1].test(SEC[s])||x[1].test(NAME[s]));return k?[k[0],'t','','업종 기준']:['업종 분류','u',SEC[s],'']};
for(const{symbol:s}of S){let v=one(s);if(!/0$/.test(s)&&SEC[s.slice(0,5)+'0']){const c=one(s.slice(0,5)+'0');if(v[1]!=='f'&&v[1]!=='n')v=c}map[s]=v;stat[v[1]]=(stat[v[1]]||0)+1}
const n=Object.keys(map).length,part=v=>Object.values(map).filter(x=>x[1]===v).length;
if(n<2000||part('f')+part('t')<800)throw new Error('분류한 종목이 너무 적습니다: '+n);
console.error('classified',n,JSON.stringify(stat));
// 테마맵에 테마처럼 보여 줄 묶음: 실적, 이슈, 업종·스팩 순
const etc=new Set(Object.values(map).filter(v=>'ieu'.includes(v[1])).map(v=>v[0])),ORDER=['실적 개선','실적 유지','실적 부진','적자 기업',...ISSUE.map(x=>x[0]).reverse(),'업종 분류','스팩'];
process.stdout.write(JSON.stringify({asOf:today,etc:ORDER.filter(n=>etc.has(n)),map}).replace(/\],"(\w{6})":/g,'],\n"$1":')+'\n');
