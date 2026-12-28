// 상장사마다 가장 최근 정기보고서의 매출·영업이익과 전년 같은 기간 값을 data/earnings.json 형태로 출력합니다(전자공시 주요계정).
//   DART_API_KEY=... node scripts/earnings.mjs
// 항목은 [매출, 전년 매출, 영업이익, 전년 영업이익] (단위 억원). 분기·반기보고서는 그 분기 석 달 치, 사업보고서는 한 해 치입니다.
// 인증키가 주소에 들어가므로 오류에는 주소를 싣지 않습니다.
const KEY=process.env.DART_API_KEY,BASE='https://opendart.fss.or.kr/api/';
if(!KEY)throw new Error('DART_API_KEY 없음');
// 해외에서 부르면 응답이 느려서 넉넉히 기다리고 세 번까지 다시 부릅니다.
const get=async(p,as,q={},ms=30000)=>{for(let i=0;;i++){try{const r=await fetch(BASE+p+'?'+new URLSearchParams({crtfc_key:KEY,...q}),{signal:AbortSignal.timeout(ms)});if(!r.ok)throw new Error('HTTP '+r.status);return await r[as]()}catch(e){if(i>=2)throw new Error('전자공시 응답 없음: '+p+' '+(e.name==='TimeoutError'?'시간 초과':e.cause?.code||e.name));await new Promise(z=>setTimeout(z,3000))}}};
// 보고서 제출 마감이 지난 것부터 최근 순서로 찾습니다.
const now=new Date(Date.now()+9*36e5),Y=now.getUTCFullYear(),today=now.toISOString().slice(0,10).replace(/-/g,'');
// [연도, 보고서 코드, 이름, 상세 유형, 제출 기간]
const REP=[[Y,'11014',`${Y}년 3분기`,'A003',`${Y}1015`,`${Y}1210`],[Y,'11012',`${Y}년 2분기`,'A002',`${Y}0720`,`${Y}0910`],[Y,'11013',`${Y}년 1분기`,'A003',`${Y}0420`,`${Y}0610`],[Y-1,'11011',`${Y-1}년 연간`,'A001',`${Y}0201`,`${Y}0415`],[Y-1,'11014',`${Y-1}년 3분기`,'A003',`${Y-1}1015`,`${Y-1}1210`]].filter(r=>today>=r[4]);
const map={};
// 이미 더 새로운 보고서로 채운 회사는 다시 부르지 않습니다.
// 회사 번호는 그 보고서를 낸 회사 목록에서 읽습니다. 전체 회사 번호 파일은 커서 해외에서 끝까지 받지 못합니다.
const filed=async([,,,ty,bgn_de,end_de])=>{const out=new Set();for(const corp_cls of['Y','K']){const pg=p=>get('list.json','json',{bgn_de,end_de,pblntf_detail_ty:ty,corp_cls,page_count:'100',page_no:String(p)}),f=await pg(1);if(f.status==='013')continue;if(f.status!=='000')throw new Error('전자공시 상태 '+f.status);
  const L=[...f.list];for(let p=2;p<=f.total_page;p+=4)(await Promise.all([0,1,2,3].filter(i=>p+i<=f.total_page).map(i=>pg(p+i)))).forEach(j=>L.push(...(j.list||[])));L.forEach(x=>x.corp_code&&!map[x.stock_code?.trim()]&&out.add(x.corp_code))}return[...out]};
const num=v=>{const n=Number(String(v??'').replace(/,/g,''));return v==null||v===''||v==='-'||!Number.isFinite(n)?null:Math.round(n/1e8*10)/10};
for(const rep of REP.slice(0,2)){
 const[y,code,label]=rep,corp=await filed(rep);console.error(label,'corp',corp.length,Math.round(performance.now()/1000)+'s');
 // 해외에서는 큰 응답이 중간에 끊기므로 한 번에 열 곳씩 작게 나눠 받습니다. 일부 묶음을 못 받아도 나머지는 씁니다.
 const parts=[];for(let i=0;i<corp.length;i+=10)parts.push(corp.slice(i,i+10));let lost=0,next=0;
 const one=async c=>{
  const j=await get('fnlttMultiAcnt.json','json',{corp_code:c.join(','),bsns_year:y,reprt_code:code});
  if(j.status!=='000'){if(j.status!=='013')throw new Error('전자공시 상태 '+j.status);return}
  const g={};for(const r of j.list){const k=/^(매출액|영업수익|수익\(매출액\))/.test(r.account_nm)?0:/^영업이익/.test(r.account_nm)?2:-1;if(k<0||!r.stock_code)continue;const o=((g[r.stock_code.trim()]??={})[r.fs_div]??=[null,null,null,null]);if(o[k]==null){o[k]=num(r.thstrm_amount);o[k+1]=num(r.frmtrm_amount)}}
  for(const[s,f]of Object.entries(g)){const v=[f.CFS,f.OFS].find(x=>x&&x[2]!=null&&x[3]!=null);if(v&&!map[s])map[s]=[label,...v]}};
 await Promise.all(Array.from({length:10},async()=>{while(next<parts.length){const c=parts[next++];await one(c).catch(e=>{lost++;if(lost>20)throw e})}}));
 console.error(label,'lost',lost,'of',parts.length,Math.round(performance.now()/1000)+'s');
}
const n=Object.keys(map).length;if(n<1500)throw new Error('실적을 찾은 회사가 너무 적습니다: '+n);
console.error('earnings',n,Math.round(performance.now()/1000)+'s');
process.stdout.write(JSON.stringify({asOf:now.toISOString().slice(0,10),source:'금융감독원 전자공시 정기보고서 주요계정(연결 우선)',unit:'억원',map}).replace(/\],"(\w{6})":/g,'],\n"$1":')+'\n');
