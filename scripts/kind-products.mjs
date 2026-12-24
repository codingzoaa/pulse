// KRX KIND 상장법인목록의 주요제품을 받아 data/kind-products.json 형태로 출력합니다. 배포할 때 저장본을 최신으로 바꿉니다.
const URL_='https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13';
const strip=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
export function parse(html){
 const rows=[...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c=>strip(c[1])));
 const h=rows.findIndex(r=>r.includes('종목코드')&&r.includes('주요제품'));if(h<0)throw Error('KIND header missing');
 const c=rows[h].indexOf('종목코드'),p=rows[h].indexOf('주요제품'),map={};
 for(const r of rows.slice(h+1))if(/^[0-9A-Z]{6}$/.test(r[c]||'')&&r[p]&&!/기업인수목적/.test(r[p]))map[r[c]]=r[p].slice(0,160);
 return map;
}
if(import.meta.url===new URL(process.argv[1],'file:').href){
 const r=await fetch(URL_,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('KIND HTTP '+r.status);
 const map=parse(new TextDecoder('euc-kr').decode(await r.arrayBuffer())),n=Object.keys(map).length;if(n<1500)throw Error('KIND products incomplete '+n);
 process.stdout.write(JSON.stringify({asOf:new Date().toISOString().slice(0,10),source:'KRX KIND 상장법인목록 주요제품',map}));console.error('products',n);
}
