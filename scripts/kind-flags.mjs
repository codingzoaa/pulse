// KRX KIND 투자주의환기종목·매매거래정지종목 목록을 받아 data/stock-flags.json 형태로 출력합니다.
const KIND='https://kind.krx.co.kr';
const strip=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
async function list(path,method,forward,extra={}){
 const r=await fetch(KIND+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'Mozilla/5.0','Referer':KIND+path+'?method='+method.replace('Sub','Main')},body:new URLSearchParams({method,forward,currentPageSize:'3000',pageIndex:'1',searchCorpName:'',repIsuSrtCd:'',...extra}),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(path+' HTTP '+r.status);
 const buf=await r.arrayBuffer(),cs=/euc-kr/i.test(r.headers.get('content-type')||'')?'euc-kr':'utf-8',html=new TextDecoder(cs).decode(buf),body=(html.match(/<tbody[\s\S]*?<\/tbody>/i)||[''])[0];
 return [...body.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(m=>[...m[0].matchAll(/<td[\s\S]*?<\/td>/gi)].map(c=>strip(c[0])));
}
const hw=await list('/investwarn/hwangiissue.do','searchHwangiIssueSub','hwangiissue_sub',{orderMode:'1',orderStat:'D'});
const ht=await list('/investwarn/tradinghaltissue.do','searchTradingHaltIssueSub','tradinghaltissue_sub',{marketType:'0'});
const hwangi=[...new Set(hw.map(c=>c[0]).filter(Boolean))],halt=[...new Set(ht.map(c=>c[1]).filter(Boolean))];
if(!hwangi.length&&!halt.length)throw Error('KIND lists empty');
process.stdout.write(JSON.stringify({asOf:new Date().toISOString(),source:'KRX KIND 투자주의환기종목·매매거래정지종목',hwangi,halt}));
console.error('hwangi',hwangi.length,'halt',halt.length,hwangi.slice(0,3),halt.slice(0,3));
