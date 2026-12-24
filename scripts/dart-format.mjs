// 공시 본문 표(dart-doc.mjs의 줄·칸)를 한 줄 설명으로 바꿉니다. 값이 없거나 앞뒤가 맞지 않으면 그 부분을 빼고, 하나도 없으면 null을 돌려줍니다.
const num=s=>{const m=String(s??'').replace(/\s/g,'').match(/^[△▲-]?[\d,]+(\.\d+)?$/);return m?+m[0].replace(/^[△▲]/,'-').replace(/,/g,''):null};
const ok=s=>s&&!/^[-–\s]*$|^(해당 ?사항 ?없음|없음|미해당|미정|비공개|.{0,12}유보.{0,12})\.?$/.test(s)?s:null;
const cut=(s,n=46)=>{s=ok(s);if(!s)return null;s=s.replace(/^[-·\s]+/,'').replace(/ㆍ/g,'·').trim();return s.length>n?s.slice(0,n-1).trim()+'…':s};
const corp=s=>cut(s&&s.replace(/[가-힣].*/,m=>m.replace(/\s*[([](?=[^)\]]*[A-Za-z]{2})[^가-힣)\]]*[)\]]?/g,' ')).replace(/\((가칭|이하|에 대한)[^)]*\)?|\((대한민국|한국|중국|미국|일본|베트남|싱가포르|호주)\)/g,' ').replace(/주식회사|\(주\)|㈜|유한회사/g,' ').replace(/\s+/g,' ').trim(),40);
export const won=v=>{if(v==null||!(Math.abs(v)>=1))return null;if(Math.abs(v)<1e4)return v.toLocaleString('ko-KR')+'원';const g=v<0?'-':'',a=Math.abs(v),c=x=>x.toLocaleString('ko-KR');if(a>=99995e7){const e=Math.round(a/1e8);return g+(e>=1e4?`${c(Math.floor(e/1e4))}조${e%1e4?` ${c(e%1e4)}억`:''}`:c(e)+'억')+' 원'}
 if(a>=1e8)return g+c(+(a/1e8).toFixed(a<1e10?1:0))+'억 원';return g+c(Math.round(a/1e4))+'만 원'};
const nz=s=>s.replace(/\s/g,'');
function T(rows){const find=(re,from=0)=>{for(let i=from;i<rows.length;i++){const j=rows[i].findIndex(c=>c.length<60&&re.test(nz(c)));if(j>=0)return[i,j]}return null};
 const val=(re,from)=>{const p=find(re,from);return p?rows[p[0]][p[1]+1]??null:null},last=(re,from)=>{const p=find(re,from);return p?rows[p[0]].at(-1):null};
 const amt=(re,from)=>{const p=find(re,from);if(!p)return null;for(const c of rows[p[0]].slice(p[1]+1)){const n=num(c);if(n!=null)return n}return null};
 return{find,val,last,amt,rows}}
const pct=(a,b,r)=>{const q=num(r);return a&&b&&q!=null&&Math.abs(a/b*100-q)<=Math.max(.15,Math.abs(q)*.02)?+q.toFixed(1):null};
const join=(...a)=>a.filter(Boolean).join(' · ')||null;
const use=(t)=>{const L=[['시설자금','시설'],['영업양수','영업 양수'],['운영자금','운영'],['채무상환','채무 상환'],['타법인증권','다른 회사 지분 취득'],['기타자금','기타']].map(([k,n])=>[n,t.amt(new RegExp('^'+k))||0]);return{sum:L.reduce((a,x)=>a+x[1],0),top:L.filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join('·')}};
const chg=(cur,prev,cell,turn)=>{if(/흑자전환|적자전환/.test(turn||''))return turn.trim();if(cur==null||prev==null||!prev)return null;if(prev<0)return cur>=0?'흑자전환':cur>prev?'적자 축소':'적자 확대';if(cur<0)return'적자전환';const q=(cur/prev-1)*100,c=num(cell);if(c!=null&&Math.abs(c-q)>Math.max(1,Math.abs(q)*.03))return null;return(q>=0?'+':'')+(Math.abs(q)>=1000?Math.round(q).toLocaleString('ko-KR'):q.toFixed(1))+'%'};
// 보통주식과 기타(종류)주식 두 줄을 더합니다.
const two=(t,re)=>{const p=t.find(re);if(!p)return null;const r=t.rows[p[0]+1]||[];return(num(t.rows[p[0]].at(-1))||0)+(/^(기타|종류)주식/.test(nz(r[0]||''))?num(r.at(-1))||0:0)||null};
const target=t=>{const p=t.find(/^1\.발행회사/);if(!p)return null;const n=t.val(/^회사명/,p[0]);return/^(중국|미국|일본|베트남|홍콩|독일)$/.test(n||'')?null:corp(n)};
const F={
 '공급계약 체결':t=>{const a=t.amt(/계약금액(총액)?\(원\)$|^계약금액총액/)??t.amt(/^확정계약금액/),p=t.find(/^3\.계약상대/),s=t.amt(/^최근매출액\(원\)/),r=pct(a,s,t.val(/^매출액대비/));
  const nm=cut(t.val(/체결계약명/)||t.val(/^1\.판매·?ㆍ?공급계약(내용|구분)/)),w=p&&corp(t.rows[p[0]][p[1]+1]);return join(won(a),nm,w&&'상대 '+w,r!=null&&`매출의 ${r}%`)},
 '공급계약 해지':t=>join(won(t.amt(/^해지금액/)),cut(t.val(/체결계약명|해지내용$/)),corp(t.val(/^3\.계약상대/))&&'상대 '+corp(t.val(/^3\.계약상대/)),cut(t.val(/해지사유/),40)),
 '잠정 실적':t=>{const u=t.rows.flat().map(c=>nz(c).match(/단위[:：]?(조원|십억원|억원|백만원|천원|원)/)).find(Boolean);if(!u)return null;const k={조원:1e12,십억원:1e9,억원:1e8,백만원:1e6,천원:1e3,원:1}[u[1]];
  const d=t.find(/^당기실적$/),c=d&&t.rows[d[0]].join(' ').match(/(20\d\d)[-.년]\s*(\d\d?)[-.월]\s*\d\d?.*?(20\d\d)[-.년]\s*(\d\d?)/);if(!c)return null;const m1=+c[2],m2=+c[4];
  const per=c[1]!==c[3]?null:m1===m2?`${m1}월`:m2-m1===2&&m2%3===0?`${m2/3}분기`:m1===1&&m2===6?'상반기':m1===1&&m2===12?'연간':`${m1}~${m2}월`;if(!per)return null;
  const one=(re,n)=>{const p=t.find(re);if(!p)return null;const r=t.rows[p[0]],i=r.findIndex(x=>/^당해실적$/.test(nz(x)));if(i<0)return null;const v=num(r[i+1]);if(v==null)return null;const f=r.length-i===8,h=f?chg(v,num(r[i+5]),r[i+6],r[i+7]):null;return`${n} ${won(v*k)||'0원'}${h?` (${h})`:''}`};
  const o=[one(/^매출액$/,'매출'),one(/^영업이익$/,'영업이익')||one(/^당기순이익$/,'순이익')].filter(Boolean).join(', ').replace(/\((?=[+-])/,'(전년비 ');if(o)return`${per} ${o}`;
  const e=t.rows.findLastIndex(r=>/^(당기순이익|지배기업)/.test(nz(r[0])));if(e<0)return null;const od=t.rows.slice(e+1).find(r=>/^수주\(백만불,누계기준\)$/.test(nz(r[0]))),ov=od&&num(od[1]);
  if(od){const h=chg(ov,num(od[5]),od[6]);return ov?`1~${m2}월 누적 수주 ${(ov/100).toFixed(1)}억 달러${h?` (전년비 ${h})`:''}`.replace('1~1월 누적','1월'):null}
  let un='',L=[];
  for(const r of t.rows.slice(e+1)){const c=nz(r[0]);if(/^2\.정보제공|누계|누적/.test(c)||/누적|누계/.test(nz(r.slice(0,2).join(''))))if(L.length||/정보제공/.test(c))break;else continue;if(/^구분/.test(c)){if(L.length)break;un=(c.match(/단위[:：]?\(?([^,)]+)/)||c.match(/^구분\(([^,)]+),%/)||[])[1]||'';continue}
   const v=num(r[1]);if(r.length!==8||v==null)continue;const h=chg(v,num(r[5]),(r[6]||'').replace('%',''),r[7]);L.push([c,`${cut(r[0],24)} ${{억원:1,백만원:1,천원:1,원:1}[un]?won(v*{억원:1e8,백만원:1e6,천원:1e3,원:1}[un]):r[1]+(un&&!/^%/.test(un)?(un==='대'?'':' ')+un:'')}${h?` (${h})`:''}`])}
  const T0=L.filter(x=>/^(총?계|합계|총합계|전체)$/.test(x[0]));L=(T0.length?T0:L.slice(0,3)).map(x=>x[1]);return L.length?`${per} ${L.join(', ').replace(/\((?=[+-])/,'(전년비 ')}`:null},
 '매출·손익 큰 변동':t=>{const u=t.rows.flat().map(c=>nz(c).match(/단위[:：]?(억원|백만원|천원|원)/)).find(Boolean),k=u&&{억원:1e8,백만원:1e6,천원:1e3,원:1}[u[1]];if(!k)return null;
  const Y=t.rows.filter(r=>/^-?(시작|종료)일$/.test(nz(r[0]))).map(r=>new Date(r[1])),mo=Y.length>1?Math.round((Y[1]-Y[0])/2629800000):0;if(!mo)return null;
  const one=(re,n)=>{const p=t.find(re);if(!p)return null;const r=t.rows[p[0]].slice(p[1]+1),v=num(r[0]);if(v==null)return null;const h=chg(v,num(r[1]),r[3],r[4]);return`${n} ${won(v*k)||'0원'}${h?` (${h})`:''}`};const o=[one(/^-?매출액$/,'매출'),one(/^-?영업이익$/,'영업이익')].filter(Boolean).join(', ');return o?(mo===12?'연간 ':`${mo}개월 `)+o.replace(/\((?=[+-])/,mo===12?'(전년비 ':'(직전 기간보다 '):null},
 '유상증자 결정':t=>{const u=use(t),m=t.val(/^5\.증자방식/);return join(won(u.sum)&&won(u.sum)+' 조달',u.top&&u.top+' 자금',cut(m,24))},
 '무상증자 결정':t=>{const p=t.find(/^\d+\.1주당신주배정/),v=p&&num(t.rows[p[0]].at(-1));return v?`1주당 ${v}주 배정`:null},
 '유무상증자 결정':t=>{const u=use(t);return join(won(u.sum)&&'유상 '+won(u.sum),u.top&&u.top+' 자금')},
 cb:t=>{const u=use(t),a=t.amt(/^2\.사채의권면/),p=t.amt(/^(전환|행사|교환)가액\(원/);const x=/교환/.test(t.rows.flat().join(' ').slice(0,900))&&t.find(/^교환대상$/),y=x&&corp((t.rows[x[0]].at(-1)||'').replace(/발행회사가 보유한|"|(기명식 )?보통주.*/g,''));return join(won(a),u.top&&u.top+' 자금',p&&(y?`교환 대상 ${y} 주당 ${p.toLocaleString('ko-KR')}원`:`주당 ${p.toLocaleString('ko-KR')}원`))},
 '다른 회사 지분·사업 인수 결정':t=>{const a=t.amt(/^(취득금액|양수금액|\d*\.?양수가액)/),q=t.find(/^\d+\.(취득|양수)후/),p=q&&num(t.val(/^지분비율/,q[0])),n=target(t)||cut(t.val(/^1\.(양수영업|영업양수)/));return join(n,won(a),p&&`인수 뒤 지분 ${p}%`,cut(t.val(/^\d+\.(취득|양수)목적/),36))},
 '보유 지분·사업 매각 결정':t=>{const a=t.amt(/^(처분금액|양도금액|\d*\.?양도가액)/);return join(target(t)||cut(t.val(/^1\.(양도영업|영업양도)/)),won(a),cut(t.val(/^\d+\.(처분|양도)목적/),36))},
 '회사 합병 결정':t=>{const p=t.find(/합병상대회사/),n=p&&corp(t.val(/^회사명/,p[0]));return join(n&&'상대 '+n,cut(t.val(/^2\.합병목적/),44))},
 '회사 분할 결정':t=>{const p=t.find(/분할설립회사|분할신설회사$/),n=p&&corp(t.val(/^회사명/,p[0]));return join(n&&'새 회사 '+n,p&&cut(t.val(/^주요사업/,p[0]),40))},
 '주식 소각 결정':t=>{const n=two(t,/^1\.소각할주식/);return join(won(t.amt(/^4\.소각예정금액/)),n&&`${n.toLocaleString('ko-KR')}주`)},
 '자사주 취득 결정':t=>{const a=t.amt(/^1\.계약금액/),b=two(t,/^\d+\.취득예정금액/),n=two(t,/^\d+\.취득예정주식/);return join(won(a)?won(a)+' 신탁 계약':won(b),!a&&n&&`${n.toLocaleString('ko-KR')}주`,!a&&/무상/.test(t.val(/^\d+\.취득방법/)||'')&&'무상으로 받음',cut(t.val(/^\d+\.(계약|취득)목적/),30))},
 '신규 시설 투자':t=>{const a=t.amt(/^투자금액/),r=pct(a,t.amt(/^자기자본\(원\)/),t.val(/^자기자본대비/));return join(won(a),cut(t.val(/투자대상/)||t.val(/^3\.투자목적/)),r!=null&&`자기자본의 ${r}%`)},
 '특허권 취득':t=>cut((t.val(/^2\.주요내용/)||'').replace(/^[\d.)\s]*특허의?\s*명칭\s*[:：]?\s*/,''),80)||cut(t.val(/^1\.제목/),80),
 '최대주주 변경':t=>{const p=t.find(/^변경후$/),a=p&&corp(t.rows[p[0]].at(-1)),r=p&&num(t.val(/^소유비율/,p[0])),b=corp(t.last(/^변경전$/));return a?join(`새 최대주주 ${a}${r?` ${r}%`:''}`,b&&b!==a&&'이전 '+b,cut(t.val(/^2\.변경사유/),34)):p&&cut(t.val(/^2\.변경사유/),44)},
 pledge:t=>{const p=t.find(/^-?명칭/),n=p&&corp(t.rows[p[0]].at(-1)),q=num(t.val(/^지분율/)),a=t.amt(/^2\.채무/),b=t.amt(/^3\.담보설정금액/);return join(n&&`최대주주 ${n}${q?` ${q}%`:''}`,won(a)&&'빌린 돈 '+won(a),won(b)&&'담보 설정 '+won(b))},
 unpledge:t=>join(corp(t.val(/^담보제공자$/)),won(t.amt(/해소된담보설정금액/))&&'담보 '+won(t.amt(/해소된담보설정금액/))+' 풀림',cut(t.val(/해소사유/),44)),
 deal:t=>{const a=corp(t.val(/^-?양수인/)),b=corp(t.val(/^-?양도인/)),q=num(t.val(/예정소유비율/));return join(a&&`사는 쪽 ${a}`,b&&'파는 쪽 '+b,won(t.amt(/^-?양수도대금\(원\)/)),q&&`인수 뒤 지분 ${q}%`)},
 undeal:t=>join(corp(t.val(/^-?양수인/))&&'사려던 쪽 '+corp(t.val(/^-?양수인/)),won(t.amt(/^-?양수도대금\(원\)/)),cut(t.val(/계약해소사유/),44)),
 stake:t=>{const L=['직전보고서제출일','이번보고서제출일'].map(k=>{const p=t.find(new RegExp('^'+k));const r=p&&t.rows.slice(p[0]).find(r=>nz(r[0])==='합계');return r?num(r.at(-1)):null});return L[0]!=null&&L[1]!=null?`${L[0]}%에서 ${L[1]}%로`:null},
 '주요 경영사항':t=>{const n=cut(t.val(/^1\.제목/),90),c=(t.rows.find(r=>/^2\.주요내용/.test(nz(r[0])))||[]).join(' ').match(/계약\s?금액\s*[:：]\s*(약\s*)?([\d,.]+\s*(?:조|억|백만|만)?\s*[\d,]*\s*(?:억|만)?\s*(?:원|달러|USD|유로))/);return join(n,c&&'계약 금액 '+(/^[\d,]+\s*원$/.test(c[2].trim())&&won(num(c[2].replace('원','')))||c[2].trim()).replace(/(\d)(원|억)/,'$1$2').replace(/억원/,'억 원'))}};
for(const k of['전환사채','신주인수권부사채','교환사채'])F[k+' 발행 결정']=F.cb;
const SUB=[[/주식담보제공계약해제/,'최대주주 주식 담보 계약 해제','unpledge'],[/주식담보제공계약/,'최대주주 주식 담보 계약','pledge'],[/주식양수도계약해제/,'최대주주 변경 계약 해제','undeal'],[/주식양수도계약/,'최대주주 변경 계약','deal'],[/소유주식변동신고서/,'최대주주 쪽 지분 변동','stake']];
// type: dart-backfill.mjs의 종류, rows: 본문 표, name: 공시 이름. 화면에 쓸 한 줄을 돌려주고, 뽑은 내용이 없으면 이름만 남깁니다.
export function format(type,rows,name=''){const t=T(rows),nm=nz(name),sub=/자회사|종속회사/.test(nm),r0=sub?corp((rows.find(r=>/^(자회사|종속회사)인$/.test(nz(r[0])))||[])[1]):null;let lab=type,key=type,d=null;
 const paren=(name.match(/\((?!공정|자율|자회사|종속회사)([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/)||[])[1];
 if(/기타(주요)?경영사항|투자판단관련/.test(nm)){d=/기타/.test(nm)&&type!=='특허권 취득'?cut(paren,90)||cut(t.val(/^1\.제(목|출사유)/),90):null;if(d)lab='';else if(/투자판단/.test(nm)){lab=type==='특허권 취득'?type:''}}
 else{const x=SUB.find(x=>x[0].test(nm));if(x)[,lab,key]=x}
 if(!d)try{d=F[key]?.(t)||null}catch{}
 if(!d&&!lab)d=cut(paren,90)||type;const w=sub?` (자회사${r0?' '+r0:''})`:'';
 return{ok:!!d,h:'[공시] '+(lab?lab+w+(d?': '+d:''):d+w)}}
