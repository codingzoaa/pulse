// KRX KIND 상장법인목록의 주요제품(map)과 최근 60일에 상장한 종목(ipo: 코드 → [이름, 상장일])을 data/kind-products.json 형태로 출력합니다. 배포할 때 저장본을 최신으로 바꿉니다.
const URL_='https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13';
const strip=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const table=html=>[...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c=>strip(c[1])));
export function parse(html){
 const rows=table(html);
 const h=rows.findIndex(r=>r.includes('종목코드')&&r.includes('주요제품'));if(h<0)throw Error('KIND header missing');
 const c=rows[h].indexOf('종목코드'),p=rows[h].indexOf('주요제품'),map={};
 for(const r of rows.slice(h+1))if(/^[0-9A-Z]{6}$/.test(r[c]||'')&&r[p]&&!/기업인수목적/.test(r[p]))map[r[c]]=r[p].slice(0,160);
 return map;
}
// 최근 상장 종목. 스팩과 코넥스는 뺍니다.
export function ipos(html,from){
 const rows=table(html),h=rows.findIndex(r=>r.includes('종목코드')&&r.includes('상장일'));if(h<0)throw Error('KIND listing date missing');
 const at=n=>rows[h].indexOf(n),c=at('종목코드'),d=at('상장일'),n=at('회사명'),m=at('시장구분'),o={};
 for(const r of rows.slice(h+1))if(/^[0-9A-Z]{6}$/.test(r[c]||'')&&/^\d{4}-\d\d-\d\d$/.test(r[d]||'')&&r[d]>=from&&!/스팩|기업인수목적/.test(r.join(' '))&&!/코넥스/.test(r[m]||''))o[r[c]]=[r[n],r[d]];
 return o;
}
if(import.meta.url===new URL(process.argv[1],'file:').href){
 const r=await fetch(URL_,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('KIND HTTP '+r.status);
 const html=new TextDecoder('euc-kr').decode(await r.arrayBuffer()),map=parse(html),ipo=ipos(html,new Date(Date.now()-60*864e5).toISOString().slice(0,10)),n=Object.keys(map).length;if(n<1500)throw Error('KIND products incomplete '+n);
 process.stdout.write(JSON.stringify({asOf:new Date().toISOString().slice(0,10),source:'KRX KIND 상장법인목록 주요제품·상장일',ipo,map}));console.error('products',n,'ipo',JSON.stringify(ipo));
}
