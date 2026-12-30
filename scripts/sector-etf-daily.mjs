// 섹터마다 시가총액이 가장 큰 국내 ETF의 일봉을 모아 data/sector-etf.json 형태로 출력합니다.
// 시가총액·당일 거래대금은 네이버 금융, 일봉은 야후 파이낸스(분배금 미반영). 배포 때마다 다시 만듭니다.
// 막대: [날짜, 시, 고, 저, 종, 거래량, 거래대금(백만원), 거래대금이 실제값이면 1, (고+저+종)/3×거래량으로 계산한 추정값이면 0]
// 구성 종목 h: {d: 기준일(모르면 ''), full: 전체면 1·상위 10종목이면 0, l: [[이름, 비중%, 코드]…]}. 마켓노트 서버(LS증권 PDF, 전체)를 먼저 쓰고, 서버가 모으지 않는 ETF는 네이버 증권의 상위 10종목을 씁니다.
// 사용: node scripts/sector-etf-daily.mjs [직전 파일] > data/sector-etf.json
import {readFileSync} from 'node:fs';
/* 섹터 분류는 ETF 이름을 보고 나눈 것입니다. 새 ETF가 상장되면 여기에 코드를 더합니다. */
const SECTORS=[
 ['반도체','396500 091160 0167A0 395160 395270 455850 091230 469150 471990 0210A0 0182R0 474590 475300 471760 388420 475310 0228G0 0093A0 0005G0 494220 486240 0239Z0 476260 0243M0 0254H0 0239Y0'],
 ['2차전지','305720 305540 364980 462010 0209D0 422420 0005D0 461950 455860 465330 446700 466810'],
 ['전력기기·AI인프라','487240 0117V0 0101N0 491820 487130 0209Z0 0222F0 0286E0'],
 ['원자력','0091P0 434730 0098F0 433500 0092B0'],
 ['조선·해운','466920 494670 0115D0 441540 445150 0141S0'],
 ['방산·우주','449450 463250 0080G0 421320 0207G0 490480 0090B0 0216Z0'],
 ['로봇','445290 0148J0 0190C0 469070 0204D0 0177X0 0155N0 0226G0'],
 ['자동차','091180 466930 464600 385520 387280 0218K0'],
 ['바이오·헬스케어','462900 364970 463050 244580 143860 0168K0 266420 261070 0000Z0 227540 0001P0 498050 0214M0 464610 0221Z0 253280 483020 307510 0229F0 0184V0'],
 ['은행·금융지주','466940 484880 091170 0089D0 498860 139270 0154F0 091220 284980 0189Z0'],
 ['증권','102970 157500 0111J0'],
 ['보험','140700'],
 ['건설','117700 139220'],
 ['철강·소재','117680 139240'],
 ['화학·에너지','117460 139250'],
 ['기계·중공업','139230 102960 227550'],
 ['운송','140710'],
 ['신재생·수소','385510 457990 377990 367770 0150K0 404120 381560 381570'],
 ['화장품','228790 0008T0 479850'],
 ['음식료·필수소비재','438900 266410 227560'],
 ['여행·유통·경기소비재','228800 322400 388280 266390 139290 326230 226380 407300'],
 ['미디어·엔터','475050 228810 395290 266360 410870 395150'],
 ['게임','300950 364990 300640 300610 395280'],
 ['소프트웨어·인터넷·AI','157490 365000 0115E0 0103T0 0105D0 470310 427120 407820'],
 ['IT 종합·전자부품','139260 363580 266370 326240 261060 0256E0'],
 ['통신·네트워크','367760 367740 0219B0 315270'],
 ['메타버스','401470 401170 400970 402460'],
 ['리츠·부동산','329200 0086B0 0153P0 476800 429740 0174J0'],
 ['지주회사','307520']
].map(([s,c])=>[s,c.split(' ')]);
const BARS=350,KEEP_FROM=Math.ceil(SECTORS.length*.9);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){let e;for(let i=0;i<4;i++){if(i)await wait(1500*2**i);try{const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)});if(r.ok)return r;e=Error(url+' HTTP '+r.status);if(r.status===404)break}catch(x){e=x}}throw e}
const kst=t=>new Date(t+9*36e5).toISOString(),now=kst(Date.now()),today=now.slice(0,10),closed=now.slice(11,16)>='15:55';
let prev=null;try{prev=JSON.parse(readFileSync(process.argv[2]||'data/sector-etf.json','utf8'))}catch{}
// 네이버를 못 받으면 직전 파일의 대표 ETF를 그대로 쓰고, 오늘 거래대금은 추정값으로 둡니다.
let N=null;try{N=new Map(JSON.parse(new TextDecoder('euc-kr').decode(await(await get('https://finance.naver.com/api/sise/etfItemList.nhn')).arrayBuffer())).result.etfItemList.map(x=>[x.itemcode,x]))}catch(e){console.error('네이버 ETF 목록 실패:',e.message);if(!prev)throw e}
const actual=new Map((prev?.etfs||[]).flatMap(e=>e.b.filter(b=>b[7]).map(b=>[e.c+b[0],b[6]])));
async function one([s,codes]){
 const old=prev?.etfs.find(e=>e.s===s),top=N?codes.filter(c=>N.has(c)).map(c=>N.get(c)).sort((a,b)=>b.marketSum-a.marketSum)[0]:null;
 const m=top?{s,n:top.itemname,c:top.itemcode,m:top.marketSum}:old&&{s,n:old.n,c:old.c,m:old.m};if(!m)throw Error(s+' 대표 ETF 없음');
 const d=(await(await get(`https://query1.finance.yahoo.com/v8/finance/chart/${m.c}.KS?range=2y&interval=1d`)).json()).chart.result[0],q=d.indicators.quote[0],by=new Map();
 d.timestamp.forEach((t,i)=>{const[o,h,l,c]=['open','high','low','close'].map(k=>q[k][i]);if([o,h,l,c].some(v=>v==null))return;
  const day=kst(t*1000).slice(0,10),v=q.volume[i]||0;if(day===today&&!closed)return;// 장중에 배포되면 오늘 봉은 넣지 않습니다(돌파는 종가로 판단)
  let a=actual.get(m.c+day)??null;if(a==null&&day===today&&top&&top.quant>=v*.98)a=top.amonut;
  by.set(day,[day,Math.round(o),Math.round(h),Math.round(l),Math.round(c),v,a??Math.round((h+l+c)/3*v/1e6),a==null?0:1])});
 const b=[...by.values()].sort((x,y)=>x[0]<y[0]?-1:1).slice(-BARS);if(b.length<2)throw Error(m.n+' 일봉 부족');
 const h=await holdings(m.c).catch(e=>{console.error(m.n,'구성 종목 실패:',e.message);return old?.c===m.c?old.h:undefined});return{...m,h,b};
}
const API='https://market-note-ls-api.kby0991.workers.dev/api/etf-holdings?symbol=',okW=l=>{const t=l.reduce((n,x)=>n+x[1],0);return l.length>0&&l.every(x=>x[0]&&Number.isFinite(x[1]))&&t>0&&t<=105};
async function holdings(c){
 try{const r=await fetch(API+c,{signal:AbortSignal.timeout(20000)}),j=r.ok?await r.json():null;if(j?.status==='READY'&&j.complete){const l=j.holdings.map(x=>[x.name,x.weight,x.symbol]);if(okW(l))return{d:j.date,full:1,l}}}catch{}
 const j=await(await get(`https://m.stock.naver.com/api/stock/${c}/etfAnalysis`)).json(),l=(j.etfTop10MajorConstituentAssets||[]).map(x=>[x.itemName,parseFloat(x.etfWeight),x.itemCode||'']);
 if(!okW(l))throw Error(c+' 구성 종목 형식');return{d:'',full:0,l};
}
const out=[];for(let i=0;i<SECTORS.length;i+=4)out.push(...await Promise.all(SECTORS.slice(i,i+4).map(x=>one(x).catch(e=>{console.error(x[0],e.message);return null}))));
const last=out.filter(Boolean).map(e=>e.b.at(-1)[0]).sort().at(-1);
// 못 받은 섹터는 직전 자료로 채우고, 새로 받은 섹터가 90%에 못 미치면 실패로 끝내 직전 파일을 쓰게 합니다.
const ok=out.filter(Boolean).length;if(ok<KEEP_FROM)throw Error(`ETF 일봉 ${ok}/${SECTORS.length}`);
const etfs=SECTORS.map(([s],i)=>out[i]||prev?.etfs.find(e=>e.s===s)).filter(Boolean);
process.stdout.write(`{"asOf":"${new Date().toISOString()}","date":"${last}","source":"네이버 금융 · 야후 파이낸스","etfs":[\n${etfs.map(e=>JSON.stringify(e)).join(',\n')}\n]}`);
console.error('sector-etf',ok+'/'+SECTORS.length,last,'실제 거래대금',etfs.filter(e=>e.b.at(-1)[7]).length,'구성 종목 전체',etfs.filter(e=>e.h?.full).length,'상위 10',etfs.filter(e=>e.h&&!e.h.full).length);
