// 마감 리뷰(market-mood-desk)의 섹터별 대장주·동반 종목으로 "이 종목이 이 테마로 묶인 날"을 세어 data/theme-days.json 형태로 출력합니다. 배포할 때 저장본을 최신으로 바꿉니다.
const URL_='https://raw.githubusercontent.com/codingzoaa/market-mood-desk/main/src/data/close-review-index.json';
// 리뷰의 섹터 이름 → 테마맵의 테마 이름. 여러 테마에 걸친 섹터는 모두 세고, 화면에서 그 테마에 속한 종목만 보여 줍니다.
const RULES=[
 [/2차전지/,['2차전지']],[/PCB/,['MLCC·PCB','반도체']],[/산단·건설|건설/,['건설·재건']],[/반도체/,['반도체']],[/우주항공/,['우주항공']],[/방산/,['방산']],[/로봇/,['로봇']],
 [/IT서비스|인터넷/,['AI·소프트웨어']],[/사이버보안/,['사이버보안']],[/화장품/,['화장품·미용기기']],[/의료 AI/,['의료AI·원격진료']],[/감염병|진단/,['백신·진단']],[/제약|바이오/,['제약·바이오']],[/탈모/,['탈모 치료']],
 [/전력·원전/,['전력설비·전선','원전']],[/전력|SOFC/,['전력설비·전선']],[/원전/,['원전']],[/조선/,['조선']],[/자동차/,['자동차·전기차']],[/통신/,['광통신·통신장비']],[/전자부품/,['스마트폰 부품','MLCC·PCB']],
 [/금융·증권/,['증권','은행·보험','창투사']],[/은행|보험/,['은행·보험']],[/증권/,['증권']],[/운송/,['해운·물류','항공·여행']],[/해운/,['해운·물류']],[/항공/,['항공·여행']],[/정유/,['정유·가스']],[/태양광/,['태양광·풍력','수소']],
 [/철강/,['철강']],[/음식료/,['음식료']],[/유통/,['유통·편의점']],[/엔터/,['엔터·콘텐츠']],[/게임/,['게임']],[/남북경협/,['남북경협']],[/지주/,['지주사']]];
const themes=n=>(RULES.find(([r])=>r.test(n))||[0,[]])[1];
// "비에이치 +22.15%", "대성산업 상승", "코세스 (상승 확인)" → 종목 이름만
const ALIAS={PSK:'피에스케이','PSK홀딩스':'피에스케이홀딩스','엔씨':'NC','LIG디펜스앤에어로스':'LIG디펜스앤에어로스페이스','LS ELECTRIC은':'LS ELECTRIC'};
const names=s=>String(s||'').replace(/\([^)]*\)/g,' ').split(/\s·\s|\|/).map(x=>x.replace(/\s*[+\-−]?\d[\d.,]*%.*$/,'').replace(/\s+(상승|하락|보합|강세|약세)(\s+확인)?\s*$/,'').replace(/^(관련 지주사|소재주)\s+/,'').trim()).filter(x=>x&&x.length<=20&&!/종가|거래대금|미확인|업종/.test(x)).map(x=>ALIAS[x]||x);
const r=await fetch(URL_);
if(!r.ok)throw new Error('close-review '+r.status);
const V=((await r.json()).reviews||[]).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.date)&&Array.isArray(x.sectors)).sort((a,b)=>a.date<b.date?-1:1);
if(V.length<20)throw new Error('리뷰가 너무 적습니다: '+V.length);
const map={},extra={},SKIP=/^(기타|소재|소비재|개별주|종목)/;
// 맞는 테마가 없는 섹터(이름이 뭉뚱그려진 것 빼고)는 따로 모아 새 테마 후보로 넘깁니다.
for(const v of V)for(const s of v.sectors){const k=(s.name||'').replace(/\s*(소형\s*)?테마$/,'').trim();if(!k||SKIP.test(k)||themes(k).length)continue;for(const n of [...names(s.leader),...names(s.companions)]){const m=(extra[k]??={});m[n]=[(m[n]?.[0]||0)+1,v.date]}}
for(const k of Object.keys(extra))if(Object.keys(extra[k]).length<3)delete extra[k];
for(const v of V){const seen=new Set();for(const s of v.sectors)for(const t of themes(s.name||''))for(const n of [...names(s.leader),...names(s.companions)]){const k=t+'|'+n;if(seen.has(k))continue;seen.add(k);const m=(map[t]??={});m[n]=[(m[n]?.[0]||0)+1,v.date]}}
console.error('days',V.length,'themes',Object.keys(map).length);
process.stdout.write(JSON.stringify({from:V[0].date,to:V.at(-1).date,days:V.length,map,extra}).replace(/\},"/g,'},\n"')+'\n');
