'use strict';
const crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const time=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const check=(v,m)=>{if(!v)throw Error(m)};
const official=h=>typeof h==='string'&&h.endsWith('.go.jp');
function allowed(value,source){
 const u=new URL(value);
 check(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&official(u.hostname)&&source.allowedHosts.includes(u.hostname),'Unapproved HTTPS source or redirect');
 return u.href;
}
function validateConfig(c,e){
 check(c&&c.schemaVersion===1&&Number.isInteger(c.maxBytes)&&c.maxBytes>0&&c.maxBytes<=16777216&&Number.isInteger(c.timeoutMs)&&c.timeoutMs>=100&&c.timeoutMs<=60000&&Number.isInteger(c.maxRedirects)&&c.maxRedirects>=0&&c.maxRedirects<=5&&Array.isArray(c.sources)&&c.sources.length>0,'Invalid collector config');
 const seen=new Set();
 for(const s of c.sources){
  check(id(s.id)&&!seen.has(s.id)&&Array.isArray(s.allowedHosts)&&s.allowedHosts.length&&s.allowedHosts.every(official)&&Array.isArray(s.factIds)&&s.factIds.every(id),'Invalid source');
  seen.add(s.id);allowed(s.url,s);
  const src=e.sources.find(x=>x.id===s.id);check(src&&src.url===s.url,'Source differs from evidence registry');
  check(JSON.stringify([...s.factIds].sort())===JSON.stringify(e.facts.filter(f=>f.sourceIds.includes(s.id)).map(f=>f.id).sort()),'Incorrect source-fact mapping');
 }
 check(c.sources.length===e.sources.length,'Incomplete source coverage');return c;
}
function validateState(s){
 check(s&&s.schemaVersion===1&&s.sources&&Object.getPrototypeOf(s.sources)===Object.prototype,'Invalid collector state');
 for(const [k,x] of Object.entries(s.sources)){
  check(id(k)&&x&&hash(x.sha256)&&time(x.observedAt)&&Number.isInteger(x.bytes)&&x.bytes>0&&typeof x.url==='string'&&typeof x.finalUrl==='string'&&typeof x.contentType==='string','Invalid prior receipt');
  for(const u of [x.url,x.finalUrl]){const p=new URL(u);check(p.protocol==='https:'&&official(p.hostname)&&!p.username&&!p.password&&!p.port,'Invalid prior URL')}
 }
 return s;
}
const emptyState=()=>({schemaVersion:1,sources:{}});
async function get(source,c,fetcher=fetch){
 let url=allowed(source.url,source),redirects=0;
 const signal=AbortSignal.timeout(c.timeoutMs);
 for(;;){
  const r=await fetcher(url,{redirect:'manual',signal,headers:{'user-agent':'Japan-PR-Planner/0.5 (public policy research)','accept':'text/html, application/xhtml+xml'}});
  if([301,302,303,307,308].includes(r.status)){
   try{await r.body?.cancel()}catch{}
   check(redirects++<c.maxRedirects&&r.headers.get('location'),'Redirect limit or missing location');
   url=allowed(new URL(r.headers.get('location'),url).href,source);continue;
  }
  if(r.status!==200){try{await r.body?.cancel()}catch{}throw Error('HTTP '+r.status)}
  const contentTypeHeader=r.headers.get('content-type')||'',contentType=contentTypeHeader.split(';')[0].trim().toLowerCase();
  try{
   check(['text/html','application/xhtml+xml'].includes(contentType),'Unexpected content type: '+contentType);
   const len=r.headers.get('content-length');check(len===null||Number.isFinite(Number(len))&&Number(len)<=c.maxBytes,'Response too large');check(r.body,'Missing response body');
  }catch(e){try{await r.body?.cancel()}catch{}throw e}
  const chunks=[];let bytes=0;
  for await(const chunk of r.body){bytes+=chunk.byteLength;if(bytes>c.maxBytes)throw Error('Response too large');chunks.push(Buffer.from(chunk))}
  const body=Buffer.concat(chunks,bytes);check(bytes>0,'Empty response');
  return {body,url:source.url,finalUrl:url,contentType,contentTypeHeader,bytes,sha256:sha(body)};
 }
}
function classify(prev,r){return !prev?'first_seen':prev.url!==r.url||prev.finalUrl!==r.finalUrl||prev.contentType!==r.contentType?'source_changed':prev.sha256===r.sha256?'unchanged':'content_changed'}
function textFromHTML(body,header=''){
 const charset=s=>[...s.matchAll(/charset\s*=\s*["']?([a-z0-9_-]+)/gi)].every(m=>/^utf-?8$/i.test(m[1]));
 if(!charset(header))return null;
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(body)}catch{return null}
 if(![...text.matchAll(/<meta\b[^>]*>/gi)].every(m=>charset(m[0])))return null;
 return text.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim();
}
function extract(source,r,e){
 if(source.id!=='jps-basic')return [];
 const text=textFromHTML(r.body,r.contentTypeHeader);if(!text)return [];
 const matches=[...text.matchAll(/昭和31年4月2日以後生まれの方[^。]{0,160}?([1-9][0-9]{0,2}(?:,[0-9]{3})+)\s*円\s*（?\s*年額/g)];
 if(matches.length!==1)return [];
 const m=matches[0],yen=Number(m[1].replace(/,/g,'')),f=e.facts.find(x=>x.id==='basic-full');
 if(!f||yen<100000||yen>3000000)return [];
 return [{factId:f.id,path:f.path,baselineValue:f.value,proposedValue:yen/10000,unit:f.unit,sourceId:source.id,sha256:r.sha256,excerpt:m[0],status:'unreviewed_hint',note:'Confirm fiscal year, full-pension wording and birth cohort; never automatically applied.'}];
}
async function collect(c,e,previous,archive,{fetcher=fetch,now=()=>new Date().toISOString()}={}){
 validateConfig(c,e);validateState(previous);
 const startedAt=now();check(time(startedAt),'Invalid start time');
 const state=JSON.parse(JSON.stringify(previous)),records=[],candidates=[];
 for(const source of c.sources){
  const prev=Object.hasOwn(previous.sources,source.id)?previous.sources[source.id]:null;
  try{
   const result=await get(source,c,fetcher),observedAt=now();check(time(observedAt)&&observedAt>=startedAt&&(!prev||observedAt>=prev.observedAt),'Invalid observation time');
   const receipt={url:result.url,finalUrl:result.finalUrl,contentType:result.contentType,bytes:result.bytes,sha256:result.sha256,observedAt};
   const status=classify(prev,receipt);await archive(result.body,receipt.sha256);
   const proposals=extract(source,result,e);
   Object.defineProperty(state.sources,source.id,{value:receipt,enumerable:true,writable:true,configurable:true});
   records.push({sourceId:source.id,status,previousSha256:prev?.sha256??null,...receipt,factIds:source.factIds});
   if(status!=='unchanged')candidates.push({sourceId:source.id,status:'review_required',reason:status,sha256:receipt.sha256,affectedFacts:source.factIds,proposals});
  }catch(err){records.push({sourceId:source.id,status:'failed',previousSha256:prev?.sha256??null,error:String(err.message||err).slice(0,500),factIds:source.factIds})}
 }
 const failed=records.filter(r=>r.status==='failed').length;
 return {state,report:{schemaVersion:1,startedAt,finishedAt:now(),baselineId:e.baselineId,coverage:{total:c.sources.length,successful:records.length-failed,failed},status:failed===records.length?'failed':failed?'partial':'complete',records,candidates,publication:'not_applied'}};
}
module.exports={sha,allowed,validateConfig,validateState,emptyState,get,classify,textFromHTML,extract,collect};
