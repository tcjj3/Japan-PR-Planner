'use strict';
const {isDeepStrictEqual}=require('node:util');
const H=require('./history');
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(s);
const url=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname}catch{return false}};
const official=s=>{const h=new URL(s).hostname;return ['go.jp'].some(x=>h.endsWith('.'+x))};
const money=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const requireThat=(x,m)=>{if(!x)throw Error(m)};
const keys=(x,allowed)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k));
const statuses=['official_confirmed','official_value_planning_use','historical_unverified','planning_assumption','source_located'];
function readPath(s,p){let v=s;for(const k of p.split('.')){requireThat(v&&Object.hasOwn(v,k),'Unknown snapshot path '+p);v=v[k]}return v}
function validateEvidence(e,s){
 H.verify(s);requireThat(e&&e.schemaVersion===1&&date(e.asOf)&&e.asOf>=s.asOf&&e.baselineId===s.snapshotId&&Array.isArray(e.sources)&&Array.isArray(e.facts),'Invalid evidence manifest');
 const ids=new Map(),facts=new Set(),paths=new Set();
 for(const x of e.sources){requireThat(id(x.id)&&!ids.has(x.id)&&url(x.url)&&date(x.checkedAt)&&x.checkedAt<=e.asOf&&typeof x.scope==='string'&&x.scope.trim()&&typeof x.agency==='string'&&x.agency.trim()&&typeof x.title==='string'&&x.title.trim(),'Invalid or duplicate source');ids.set(x.id,x)}
 for(const f of e.facts){
  requireThat(id(f.id)&&!facts.has(f.id)&&statuses.includes(f.status)&&Array.isArray(f.sourceIds)&&new Set(f.sourceIds).size===f.sourceIds.length&&f.sourceIds.every(x=>ids.has(x))&&typeof f.note==='string'&&f.note.trim()&&typeof f.unit==='string','Invalid evidence fact');facts.add(f.id);
  if(f.path!==null){requireThat(typeof f.path==='string'&&!paths.has(f.path)&&isDeepStrictEqual(readPath(s,f.path),f.value),'Baseline mismatch: '+f.id);paths.add(f.path)}
  else requireThat(f.status==='source_located'&&f.value===null,'Unresolved fact cannot carry a verified value');
  if(f.status.startsWith('official_'))requireThat(f.path!==null&&f.sourceIds.length>0&&f.sourceIds.every(x=>official(ids.get(x).url)),'Official provenance required: '+f.id);
  if(f.status==='source_located')requireThat(f.sourceIds.length>0&&f.value===null,'Located source cannot substitute for data');
 }
 for(const p of [...Object.keys(s.policy).filter(k=>k!=='statsYear').map(k=>'policy.'+k),'rules.capSchedule','rules.incomeEffective','rules.fullGuidelineEffective','statistics','scenario.singleLine','scenario.policyFactor'])requireThat(paths.has(p),'Missing evidence coverage: '+p);
 // The model's policy choices must not be promoted merely because their numeric values have a source.
 for(const [p,status] of [['policy.target','official_value_planning_use'],['scenario.singleLine','planning_assumption'],['scenario.policyFactor','planning_assumption'],['statistics','historical_unverified']])requireThat(e.facts.find(f=>f.path===p).status===status,'Unexpected provenance promotion: '+p);
 return e;
}
const routes=['ordinary','hsp70','hsp80','jskip','spouse','other'];
const regimes=['pre_income_change','income_only','full_guideline'];
function validateCases(db){
 requireThat(db&&db.schemaVersion===1&&date(db.asOf)&&Array.isArray(db.cases),'Invalid case database');
 const ids=new Set(),sources=new Set();
 for(const x of db.cases){
  requireThat(keys(x,['id','sourceUrl','sourceType','evidenceStatus','observedAt','applicationDate','decisionDate','route','household','income','incomeBasis','outcome','refusalReason'])&&id(x.id)&&!ids.has(x.id)&&url(x.sourceUrl)&&!sources.has(x.sourceUrl),'Invalid/duplicate case or unsupported fields');
  ids.add(x.id);sources.add(x.sourceUrl);
  requireThat(['official_anonymized','professional_anonymized','self_report'].includes(x.sourceType)&&['reviewed','unverified'].includes(x.evidenceStatus),'Invalid case source status');
  requireThat(date(x.observedAt)&&date(x.applicationDate)&&date(x.decisionDate)&&x.applicationDate<=x.decisionDate&&x.decisionDate<=x.observedAt&&x.observedAt<=db.asOf,'Invalid case chronology');
  requireThat(routes.includes(x.route)&&Number.isInteger(x.household)&&x.household>=1&&x.household<=20&&(x.income===null||money(x.income))&&['household_gross_annual','unknown'].includes(x.incomeBasis)&&['approved','refused'].includes(x.outcome)&&['income_explicit','other','unknown','not_applicable'].includes(x.refusalReason),'Invalid case classification');
  requireThat(x.outcome==='approved'?x.refusalReason==='not_applicable':x.refusalReason!=='not_applicable','Refusal reason/outcome mismatch');
 }
 return db;
}
function regime(d,s){return d<s.rules.incomeEffective?'pre_income_change':d<s.rules.fullGuidelineEffective?'income_only':'full_guideline'}
function summarize(db,s,q){
 validateCases(db);H.verify(s);
 requireThat(q&&routes.includes(q.route)&&Number.isInteger(q.household)&&q.household>=1&&q.household<=20&&regimes.includes(q.regime)&&date(q.asOf)&&q.asOf<=db.asOf,'Invalid cohort');
 const matched=db.cases.filter(x=>x.route===q.route&&x.household===q.household&&regime(x.applicationDate,s)===q.regime&&regime(x.decisionDate,s)===q.regime&&x.observedAt<=q.asOf);
 const usable=matched.filter(x=>x.evidenceStatus==='reviewed'&&x.sourceType!=='self_report'&&x.incomeBasis==='household_gross_annual'&&x.income!==null);
 const approvals=usable.filter(x=>x.outcome==='approved'),refusals=usable.filter(x=>x.outcome==='refused'&&x.refusalReason==='income_explicit');
 const minApproval=approvals.length?Math.min(...approvals.map(x=>x.income)):null;
 const maxIncomeRefusal=refusals.length?Math.max(...refusals.map(x=>x.income)):null;
 return {cohort:q,matched:matched.length,usable:usable.length,approved:approvals.length,incomeRefused:refusals.length,otherOrUnknownRefusals:usable.length-approvals.length-refusals.length,excluded:matched.length-usable.length,minObservedApprovedIncome:minApproval,maxObservedIncomeRefusal:maxIncomeRefusal,overlap:minApproval!==null&&maxIncomeRefusal!==null?maxIncomeRefusal>=minApproval:null,threshold:null,status:!usable.length?'insufficient_evidence':'descriptive_only',note:'Nonrepresentative observed cases; no approval probability, no inferred threshold, no automatic change to planning assumptions. Cases spanning policy regimes are excluded.',caseIds:usable.map(x=>x.id)};
}
module.exports={validateEvidence,validateCases,summarize,regime};
