/* Versioned snapshot comparison. No I/O, no mutation. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine'));else root.JPPRHistory=factory(root.JPPR)})(typeof globalThis!=='undefined'?globalThis:this,function(engine){
'use strict';
const VERSION='0.3.0',copy=x=>JSON.parse(JSON.stringify(x));
function verify(s){
 engine.verifySnapshot(s);
 if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(s.snapshotId))throw Error('Invalid snapshot ID');
 for(const key of ['immigration','effectiveDates','annualPension','rate','capSchedule','bonusCap','statistics','singleLine','scenario']){
  const p=s.provenance[key];
  if(!p||typeof p.status!=='string'||!p.status.trim())throw Error('Missing provenance: '+key);
  if(p.status==='verified'&&(!/^https:\/\//.test(p.url||'')||!p.checked||!validDate(p.checked)||p.checked>s.asOf))throw Error('Invalid verified provenance: '+key);
 }
 return s;
}
function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s}
function catalog(m,snapshots){
 if(!m||m.schemaVersion!==1||!Array.isArray(m.snapshots)||!m.snapshots.length||!Array.isArray(snapshots)||m.snapshots.length!==snapshots.length)throw Error('Invalid catalog');
 const ids=new Set(),files=new Set();
 for(let i=0;i<m.snapshots.length;i++){
  const r=m.snapshots[i],s=verify(snapshots[i]);
  if(!r||r.id!==s.snapshotId||r.asOf!==s.asOf||!validDate(r.asOf)||!/^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/.test(r.file)||r.file==='manifest.json'||ids.has(r.id)||files.has(r.file))throw Error('Invalid or duplicate catalog entry');
  ids.add(r.id);files.add(r.file);
 }
 if(!ids.has(m.defaultId))throw Error('Default snapshot missing');
 return copy({manifest:m,snapshots});
}
function byId(c,id){const s=c.snapshots.find(x=>x.snapshotId===id);if(!s)throw Error('Unknown snapshot: '+id);return copy(s)}
function asOf(c,date){
 if(!validDate(date))throw Error('Invalid as-of date');
 const eligible=c.snapshots.filter(s=>s.asOf<=date).sort((a,b)=>b.asOf.localeCompare(a.asOf));
 if(!eligible.length)throw Error('No snapshot observed by '+date);
 if(eligible.length>1&&eligible[0].asOf===eligible[1].asOf)throw Error('Ambiguous observation date; select explicit snapshot ID');
 return copy(eligible[0]);
}
function diff(a,b,path='',out=[]){
 if(a===b)return out;
 if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
  for(const k of [...new Set([...Object.keys(a),...Object.keys(b)])].sort())diff(Object.hasOwn(a,k)?a[k]:undefined,Object.hasOwn(b,k)?b[k]:undefined,path?path+'.'+k:k,out);
 }else if(JSON.stringify(a)!==JSON.stringify(b))out.push({path,before:a===undefined?null:copy(a),after:b===undefined?null:copy(b),kind:a===undefined?'added':b===undefined?'removed':'changed'});
 return out;
}
const metrics={incomeLine:r=>r.inc,pensionLine:r=>r.req,combined:r=>r.combined,referenceIncome:r=>r.referenceGross,referenceMonthlyPension:r=>r.policyAnnual/12,actualMonthlyPension:r=>r.actual/12,assetGap:r=>r.assetGap,historicAssetGap:r=>r.historicAssetGap,requiredMainGross:r=>r.g};
function compare(left,right,fixed){
 verify(left);verify(right);
 if(left.snapshotId===right.snapshotId&&diff(left,right).length)throw Error('Snapshot ID collision: different contents require a new ID');
 const common=fixed?copy(fixed):engine.defaults(left),run=s=>{
  const d=engine.defaults(s);d.scenario=copy(common.scenario);d.personal=copy(common.personal);
  const r=engine.calc(d,s);
  return {values:Object.fromEntries(Object.entries(metrics).map(([k,f])=>[k,f(r)])),statStatus:r.statStatus,incomeEffective:r.incomeEffective,pensionEffective:r.pensionEffective};
 };
 const a=run(left),b=run(right);
 return {version:VERSION,unit:left.unit,baseline:left.snapshotId,candidate:right.snapshotId,baselineAsOf:left.asOf,candidateAsOf:right.asOf,mode:'fixed-scenario-and-personal; policy/statistics/rules from each snapshot',fixed:{scenario:copy(common.scenario),personal:copy(common.personal)},changes:diff(left,right),baselineStatus:a.statStatus,candidateStatus:b.statStatus,effective:{baseline:{income:a.incomeEffective,pension:a.pensionEffective},candidate:{income:b.incomeEffective,pension:b.pensionEffective}},metrics:Object.fromEntries(Object.keys(metrics).map(k=>[k,{before:a.values[k],after:b.values[k],delta:a.values[k]===null||b.values[k]===null?null:b.values[k]-a.values[k]}]))};
}
return {VERSION,verify,catalog,byId,asOf,diff,compare};
});
