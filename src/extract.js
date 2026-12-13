'use strict';
const C=require('./collector');
const check=(v,m)=>{if(!v)throw Error(m)};
const norm=s=>String(s).normalize('NFKC').replace(/\s/g,'');
const groups=['h1','h2','h3','h4','h5','h6'];
function decode(bytes,encoding){
 check(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=16777216,'Invalid raw input');
 check(['utf-8','shift_jis'].includes(encoding),'Unsupported encoding');
 return new TextDecoder(encoding,{fatal:true}).decode(bytes).replace(/^\uFEFF/,'');
}
function csv(text){
 const rows=[];let row=[],field='',quoted=false,closed=false;
 const cell=()=>{row.push(field);field='';closed=false};
 const line=()=>{cell();rows.push(row);row=[];check(rows.length<=50000,'Too many rows')};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
  if(c===','){cell();continue}if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;line();continue}
  if(c==='"'&&!field&&!closed){quoted=true;continue}
  check(c!=='"'&&!closed,'Malformed CSV quoting');field+=c;
 }
 check(!quoted,'Unclosed CSV quote');if(field||row.length||closed)line();return rows;
}
function verifyReceipt(raw,receipt,source){
 check(receipt&&receipt.sourceId===source.id&&receipt.url===source.url&&receipt.sha256===C.sha(raw)&&receipt.bytes===raw.length&&typeof receipt.observedAt==='string'&&Number.isFinite(Date.parse(receipt.observedAt)),'Receipt or raw digest mismatch');
 C.allowed(receipt.finalUrl,source);return receipt;
}
function htmlHints(source,raw,receipt,evidence){
 verifyReceipt(raw,receipt,source);
 const text=C.textFromHTML(raw,receipt.contentTypeHeader||receipt.contentType);
 if(!text)return {status:'unparsed',proposals:[]};
 const output=[],add=(factId,value,excerpt)=>{
  const f=evidence.facts.find(x=>x.id===factId&&x.sourceIds.includes(source.id));if(!f)return;
  output.push({factId,path:f.path,baselineValue:f.value,proposedValue:value,unit:f.unit,sourceId:source.id,sha256:receipt.sha256,excerpt,status:'unreviewed_hint'});
 };
 const one=(rx,fn)=>{const ms=[...text.matchAll(rx)];if(ms.length===1)fn(ms[0])};
 if(source.id==='jps-basic')return {status:'parsed',proposals:C.extract(source,{body:raw,contentTypeHeader:receipt.contentTypeHeader||receipt.contentType,sha256:receipt.sha256},evidence)};
 if(source.id==='jps-rate')one(/5\.481\s*(?:（[^）]{0,60}）\s*)?(?:÷|\/)\s*1,?000/g,m=>add('rate',.005481,m[0]));
 if(source.id==='jps-bonus')one(/厚生年金(?:保険)?[^。]{0,80}?(?:1カ月|1か月|1ヶ月|1月|1カ月あたり|1月あたり)[^。]{0,50}?150万円/g,m=>add('bonus-cap',150,m[0]));
 if(source.id==='mhlw-cap')one(/2027年\s*[９9]月に68万円[、,]\s*2028年\s*[９9]月に71万円[、,]\s*2029年\s*[９9]月に75万円/g,m=>add('cap-schedule',[{from:'2026-01',cap:65},{from:'2027-09',cap:68},{from:'2028-09',cap:71},{from:'2029-09',cap:75}],m[0]));
 return {status:output.length?'parsed':'no_unique_match',proposals:output};
}
function table36(raw,meta){
 check(meta&&meta.table===36&&Number.isInteger(meta.surveyYear)&&meta.surveyYear>=1986&&meta.incomeYear===meta.surveyYear-1&&meta.unit==='JPY_10000/year'&&meta.scope==='all_survey_households_scope_not_pr_verified'&&['utf-8','shift_jis'].includes(meta.encoding),'Invalid table metadata');
 const url=new URL(meta.url);check(url.protocol==='https:'&&url.hostname==='www.e-stat.go.jp'&&!url.username&&!url.password&&!url.port,'Invalid e-Stat source URL');
 check(typeof meta.observedAt==='string'&&Number.isFinite(Date.parse(meta.observedAt))&&meta.sha256===C.sha(raw),'Invalid CSV observation or digest');
 const rows=csv(decode(raw,meta.encoding)),m=meta.mapping;
 check(m&&Number.isInteger(m.headerRow)&&m.headerRow>=0&&Number.isInteger(m.labelColumn)&&m.labelColumn>=0&&Number.isInteger(m.valueColumn)&&m.valueColumn>=0&&m.labelColumn!==m.valueColumn&&Array.isArray(m.headerChecks)&&m.headerChecks.length>=3,'Explicit header mapping required');
 const all=rows.slice(0,m.headerRow+1).flat().map(norm).join('|');
 check(/第0*36表/.test(all)&&all.includes('世帯人員別')&&all.includes('平均所得')&&all.includes('万円'),'Not a matching table 36 header');
 const era=meta.surveyYear>=2019?'令和'+(meta.surveyYear-2018):'平成'+(meta.surveyYear-1988);
 check(all.includes(era+'年')||all.includes(String(meta.surveyYear)+'年'),'Survey year not found in header');
 for(const h of m.headerChecks){check(Number.isInteger(h.row)&&h.row>=0&&h.row<=m.headerRow&&Number.isInteger(h.column)&&h.column>=0&&typeof h.text==='string'&&norm(rows[h.row]?.[h.column]??'')===norm(h.text),'Header mismatch')}
 const valueChecks=m.headerChecks.filter(h=>h.column===m.valueColumn).map(h=>norm(h.text));
 check(valueChecks.some(x=>x==='平均所得'||x==='平均所得金額')&&valueChecks.some(x=>x==='1世帯当たり')&&valueChecks.some(x=>x==='万円'),'Selected column must explicitly identify household mean income and 万円');
 const found={},locations={};
 for(let j=m.headerRow+1;j<rows.length;j++){
  const label=norm(rows[j][m.labelColumn]??'');let k=null;
  if(/^[1-5]人$/.test(label))k='h'+label[0];else if(/^6人(?:以上|及び以上)$/.test(label))k='h6';
  if(!k)continue;
  check(!Object.hasOwn(found,k),'Duplicate household row '+k);
  const rawCell=norm(rows[j][m.valueColumn]??'');
  check(/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(rawCell),'Missing or invalid numeric cell '+k);
  const v=Number(rawCell.replace(/,/g,''));check(Number.isFinite(v)&&v>0&&v<100000,'Invalid income cell '+k);
  found[k]=v;locations[k]={row:j,column:m.valueColumn,label,raw:rows[j][m.valueColumn]};
 }
 check(groups.every(k=>Object.hasOwn(found,k)),'Incomplete household groups (do not invent or combine 6+ values)');
 return {schemaVersion:1,status:'review_required',sourceId:'estat-2025-36',sourceUrl:meta.url,sha256:meta.sha256,observedAt:meta.observedAt,surveyYear:meta.surveyYear,incomeYear:meta.incomeYear,unit:meta.unit,scope:meta.scope,statistics:found,locations,publication:'not_applied',note:'Table values are not yet verified as Japanese-national-household PR criteria; mapping and raw provenance require review.'};
}
module.exports={decode,csv,verifyReceipt,htmlHints,table36};
