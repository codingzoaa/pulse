// OpenDART 공시 본문(zip)을 받아 표의 칸 글자만 줄 단위로 돌려줍니다.
import {inflateRawSync} from 'node:zlib';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export function unzip(b){let e=b.length-22;while(e>=0&&b.readUInt32LE(e)!==0x06054b50)e--;if(e<0)return[];const out=[];let p=b.readUInt32LE(e+16);
 for(let n=b.readUInt16LE(e+10);n--;){const m=b.readUInt16LE(p+10),cs=b.readUInt32LE(p+20),nl=b.readUInt16LE(p+28),xl=b.readUInt16LE(p+30),cl=b.readUInt16LE(p+32),lo=b.readUInt32LE(p+42),st=lo+30+b.readUInt16LE(lo+26)+b.readUInt16LE(lo+28),d=b.subarray(st,st+cs);out.push(m===8?inflateRawSync(d):d);p+=46+nl+xl+cl}return out}
const text=b=>{const u=new TextDecoder('utf-8').decode(b);return(u.match(/\ufffd/g)||[]).length>5?new TextDecoder('euc-kr').decode(b):u};
const strip=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
export const rowsOf=x=>[...x.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi,'').matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<(t[dheu])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(c=>strip(c[2])).filter(Boolean)).filter(r=>r.length);
export async function doc(key,no){for(let k=0;;k++){try{const r=await fetch('https://opendart.fss.or.kr/api/document.xml?'+new URLSearchParams({crtfc_key:key,rcept_no:no}),{signal:AbortSignal.timeout(30000)}),b=Buffer.from(await r.arrayBuffer());
  if(b.readUInt32LE(0)!==0x04034b50)throw new Error('본문 없음 '+strip(b.toString('utf8')).slice(0,80));return unzip(b).flatMap(f=>rowsOf(text(f)))}catch(e){if(k>=3||/본문 없음/.test(e.message))throw new Error(String(e.message).replaceAll(key,'***'));await wait(20000*(k+1))}}}
