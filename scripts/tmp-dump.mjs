import {writeFileSync} from 'node:fs';const R={};
// 뉴스 재료가 쌓이기 전 기간을 전자공시(OpenDART) 본문을 한 줄로 요약해 채웁니다. 한 번만 돌리는 스크립트이고, 결과를 data/catalyst-history.json에 합쳐 저장합니다.
// 사용: DART_API_KEY=... node scripts/dart-backfill.mjs 2026-06-29 2026-11-26 > out.json
import {doc} from './dart-doc.mjs';
import {format} from './dart-format.mjs';
const KEY=process.env.DART_API_KEY,[from,to]=process.argv.slice(2);
if(!KEY)throw new Error('DART_API_KEY가 없습니다');
const PICK=[[/단일판매.*공급계약.*해지/,'공급계약 해지'],[/단일판매.*공급계약/,'공급계약 체결'],[/영업\(잠정\)실적|잠정.*실적/,'잠정 실적'],[/매출액또는손익구조/,'매출·손익 큰 변동'],[/유무상증자결정/,'유무상증자 결정'],[/유상증자결정/,'유상증자 결정'],[/무상증자결정/,'무상증자 결정'],
 [/전환사채권발행결정/,'전환사채 발행 결정'],[/신주인수권부사채권발행결정/,'신주인수권부사채 발행 결정'],[/교환사채권발행결정/,'교환사채 발행 결정'],[/(타법인주식및출자증권|영업)양수결정|타법인주식및출자증권취득결정/,'다른 회사 지분·사업 인수 결정'],[/타법인주식및출자증권(처분|양도)결정|영업양도결정/,'보유 지분·사업 매각 결정'],
 [/회사분할합병결정|회사합병결정/,'회사 합병 결정'],[/회사분할결정/,'회사 분할 결정'],[/주식소각결정/,'주식 소각 결정'],[/자기주식취득(신탁계약체결)?결정/,'자사주 취득 결정'],[/신규시설투자/,'신규 시설 투자'],[/특허권취득/,'특허권 취득'],[/최대주주변경/,'최대주주 변경'],[/투자판단관련주요경영사항/,'주요 경영사항']];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function page(q){for(let k=0;;k++){try{const r=await fetch('https://opendart.fss.or.kr/api/list.json?'+new URLSearchParams({crtfc_key:KEY,page_count:'100',...q}),{signal:AbortSignal.timeout(30000)});const j=await r.json();
  if(j.status==='013')return{list:[],total_page:0};if(j.status!=='000')throw new Error('DART '+j.status+' '+j.message);return j}catch(e){if(k>=3)throw new Error(String(e.message).replaceAll(KEY,'***'));await wait(2000*(k+1))}}}
// 회사 번호 없이 찾으면 한 번에 3개월까지라 한 달씩 나눕니다.
const spans=[];for(let a=new Date(from+'T00:00:00Z'),z=new Date(to+'T00:00:00Z');a<=z;){const b=new Date(Math.min(+z,+a+29*864e5));spans.push([a,b].map(d=>d.toISOString().slice(0,10).replace(/-/g,'')));a=new Date(+b+864e5)}
const days={},stat={},jobs=[];let calls=0,seen=0;
for(const[bgn_de,end_de]of spans)for(const pblntf_ty of['B','I'])for(const corp_cls of['Y','K']){
 const q={bgn_de,end_de,pblntf_ty,corp_cls},first=await page({...q,page_no:'1'}),rows=[...first.list];calls++;
 for(let p=2;p<=first.total_page;p+=5){const L=await Promise.all([0,1,2,3,4].filter(i=>p+i<=first.total_page).map(i=>page({...q,page_no:String(p+i)})));L.forEach(j=>rows.push(...j.list));calls+=L.length}
 for(const x of rows){seen++;const nm=x.report_nm.trim();if(!/^[0-9A-Z]{6}$/.test(x.stock_code||'')||/정정\]|매매거래정지/.test(nm))continue;
  const hit=PICK.find(([r])=>r.test(nm.replace(/\s/g,'')));if(!hit)continue;const d=x.rcept_dt.replace(/(....)(..)(..)/,'$1-$2-$3'),w=new Date(d+'T12:00:00Z').getUTCDay();if(!w||w>5)continue;
  const sub=/투자판단/.test(nm)&&(nm.match(/\((.+)\)\s*$/)||[])[1],h='[공시] '+(sub&&!/자회사/.test(sub)?sub:hit[1])+(/자회사/.test(nm)?' (자회사)':'');
  const L=(days[d]??={i:[],w:{}}).i;if(!L.some(y=>y[4]===x.rcept_no)){L.push([x.stock_code,x.corp_name,h,1,x.rcept_no]);jobs.push({row:L.at(-1),type:hit[1],nm});stat[hit[1]]=(stat[hit[1]]||0)+1}}}
// 본문을 열어 금액·상대방·실적 숫자를 붙입니다. 뽑지 못하면 제목만 남깁니다. DART가 1분에 1,000번쯤 넘으면 연결을 끊어서 1초에 4번쯤만 부릅니다.
let next=0,bare=0;const errs={};
await Promise.all(Array.from({length:4},async()=>{while(next<jobs.length){const{row,type,nm}=jobs[next++],pause=wait(900);try{const f=format(type,(R[row[4]]=[type,nm,await doc(KEY,row[4])])[2],nm);
 row[2]=f.h;if(!f.ok)bare++}catch(e){const m=String(e.message).replaceAll(KEY,'***');errs[m]=(errs[m]||0)+1}await pause}}));
for(const v of Object.values(days)){const u=new Set();v.i=v.i.filter(y=>!u.has(y[0]+y[2])&&u.add(y[0]+y[2]))}
console.error('docs',jobs.length,'title only',bare,'errors',JSON.stringify(errs));
console.error('calls',calls,'rows',seen,'days',Object.keys(days).length,JSON.stringify(stat));
process.stdout.write(JSON.stringify(days));

for(const k in R)R[k][2]=R[k][2].slice(0,45).map(r=>r.slice(0,9).map(c=>c.slice(0,130)));writeFileSync('docs.json',JSON.stringify(R));