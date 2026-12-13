/* Observational research, not a legal classifier or fit to approval probability. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.JPPRCalibration=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const check=(x,m)=>{if(!x)throw Error(m)},month=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x),date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x,finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const routes=['ordinary','hsp70','hsp80','jskip','spouse','other','unknown'];
const regimes=['old','transition_income','new_income','full','uncertain'];
function validate(db){
 check(db&&db.schemaVersion===1&&date(db.asOf)&&Array.isArray(db.sources)&&Array.isArray(db.cases)&&db.policy.transitionStart==='2026-04'&&db.policy.incomeEffective==='2026-10'&&db.policy.fullEffective==='2027-04','Invalid case registry');
 const sources=new Map(),urls=new Set(),ids=new Set(),pairs=new Set();
 for(const x of db.sources){const u=new URL(x.url);check(typeof x.id==='string'&&!sources.has(x.id)&&u.protocol==='https:'&&!u.username&&!u.password&&!urls.has(u.href)&&date(x.published)&&date(x.reviewed)&&x.published<=x.reviewed&&x.reviewed<=db.asOf&&['professional_firsthand','official_anonymized','self_report'].includes(x.type),'Invalid source');sources.set(x.id,x);urls.add(u.href)}
 for(const c of db.cases){
  const s=sources.get(c.sourceId),pair=c.sourceId+'/'+c.sourceCase;
  check(typeof c.id==='string'&&!ids.has(c.id)&&s&&typeof c.sourceCase==='string'&&c.sourceCase&&!pairs.has(pair)&&month(c.applicationMonth)&&month(c.decisionMonth)&&c.applicationMonth<=c.decisionMonth&&c.decisionMonth<=s.published.slice(0,7),'Invalid case identity or chronology');
  ids.add(c.id);pairs.add(pair);
  check(routes.includes(c.route)&&(c.household===null||Number.isInteger(c.household)&&c.household>=1&&c.household<=20)&&['single','couple_only','other','unknown'].includes(c.structure)&&(c.structure!=='single'||c.household===1)&&(c.structure!=='couple_only'||c.household===2),'Invalid cohort fields');
  check(c.income===null||finite(c.income.value)&&['exact','approximate'].includes(c.income.precision)&&['household_gross_annual','reported_annual_income_unspecified'].includes(c.income.basis)&&['documented_continuous','unknown'].includes(c.income.history),'Invalid income evidence');
  check(['approved','refused'].includes(c.outcome)&&(c.outcome==='approved'?c.reason==='not_applicable':['income_reported','pension_assets_reported','economic_joint_reported','other','unknown'].includes(c.reason))&&[true,false,null].includes(c.reportedNewIncomeApplied),'Invalid outcome');
 }
 return db;
}
function regime(c){
 const a=c.applicationMonth,d=c.decisionMonth;
 if(a<'2026-04'||d<'2026-10')return 'old';
 if(a>='2027-04')return 'full';
 if(a>='2026-10')return 'new_income';
 // With month-only decisions in October, retain uncertainty absent explicit source confirmation.
 if(d==='2026-10'&&c.reportedNewIncomeApplied!==true)return 'uncertain';
 return 'transition_income';
}
function evaluate(db,statistics,{household=1,route='unknown',regimeFilter='income',asOf=db.asOf,anchor=500,approxMargin=10}={}){
 validate(db);check(Number.isInteger(household)&&household>=1&&household<=6&&routes.includes(route)&&['income',...regimes].includes(regimeFilter)&&date(asOf)&&asOf<=db.asOf&&finite(anchor)&&anchor<=100000&&finite(approxMargin)&&approxMargin<=1000,'Invalid query');
 const sourceMap=new Map(db.sources.map(x=>[x.id,x])),selected=db.cases.filter(c=>sourceMap.get(c.sourceId).reviewed<=asOf&&c.household===household&&(route==='unknown'||c.route===route)&&(regimeFilter==='income'?['new_income','transition_income'].includes(regime(c)):regime(c)===regimeFilter));
 const strict=[],exploratory=[],excluded=[];
 for(const c of selected){
  const source=sourceMap.get(c.sourceId),reasons=[];
  if(c.route==='unknown')reasons.push('route_unknown');
  if(c.route==='spouse')reasons.push('independent_livelihood_exception');
  if(source.type==='self_report')reasons.push('self_report');
  if(!c.income)reasons.push('income_missing');
  else {if(c.income.basis!=='household_gross_annual')reasons.push('income_basis_unspecified');if(c.income.history!=='documented_continuous')reasons.push('history_unknown');if(c.income.precision!=='exact')reasons.push('approximate_income')}
  if(c.outcome==='refused'&&c.reason!=='income_reported')reasons.push('non_income_or_unknown_refusal');
  if(!reasons.length)strict.push(c);else excluded.push({id:c.id,reasons});
  if(source.type!=='self_report'&&c.route!=='spouse'&&c.income&&(c.outcome==='approved'||c.reason==='income_reported'))exploratory.push(c);
 }
 const base=statistics.groups[0].mean,mean=statistics.groups[household-1].mean,models=[{id:'raw_household_mean',threshold:mean},{id:'historical_scaled',threshold:anchor*mean/base}];
 if(household===1)models.push({id:'salary_average_anchor_487_hypothesis',threshold:487});
 if(household===2){const couple=statistics.additionalGroups.find(x=>x.label==='couple_only');models.push({id:'couple_structure_scaled',threshold:anchor*couple.mean/base,structure:'couple_only'})}
 const results=models.map(model=>{
  const observations=exploratory.filter(c=>!model.structure||c.structure===model.structure).map(c=>{
   const v=c.income.value,delta=c.income.precision==='approximate'?approxMargin:0,lo=Math.max(0,v-delta),hi=v+delta;
   // Conditional one-variable rule: income must exceed threshold; refusal does not prove an amount gate.
   const direction=c.outcome==='approved'?(lo>model.threshold?'consistent':hi<=model.threshold?'tension':'ambiguous'):(hi<=model.threshold?'consistent':lo>model.threshold?'tension':'ambiguous');
   return {id:c.id,sourceId:c.sourceId,range:[lo,hi],direction};
  });
  return {...model,observations,counts:{consistent:observations.filter(x=>x.direction==='consistent').length,tension:observations.filter(x=>x.direction==='tension').length,ambiguous:observations.filter(x=>x.direction==='ambiguous').length},independentPublishers:new Set(observations.map(x=>sourceMap.get(x.sourceId).publisher)).size};
 });
 // For the historical scale only: conditional feasibility if every case were a scalar gate.
 // Bounds use the configured income ranges, never imply actual administrative thresholds.
 function anchorBand(robust){
  let lower=0,upper=null;
  for(const c of exploratory){const v=c.income.value,m=c.income.precision==='approximate'?approxMargin:0,lo=Math.max(0,v-m),hi=v+m;
   if(c.outcome==='refused')lower=Math.max(lower,(robust?hi:lo)*base/mean);
   else {const b=(robust?lo:hi)*base/mean;upper=upper===null?b:Math.min(upper,b)}
  }
  return {lowerInclusive:lower,upperExclusive:upper,nonempty:upper===null||lower<upper};
 }
 const conditionalAnchorBands=exploratory.length?{possible:anchorBand(false),robust:anchorBand(true),status:'hypothetical_scalar_gate_only'}:null;
 const refusal=exploratory.filter(c=>c.outcome==='refused'),approval=exploratory.filter(c=>c.outcome==='approved');
 return {asOf,household,route,regimeFilter,approxMargin,matched:selected.length,strictCount:strict.length,exploratoryCount:exploratory.length,publishers:new Set(exploratory.map(x=>sourceMap.get(x.sourceId).publisher)).size,excluded,reportedHighestRefusal:refusal.length?Math.max(...refusal.map(c=>c.income.value)):null,reportedLowestApproval:approval.length?Math.min(...approval.map(c=>c.income.value)):null,officialThreshold:null,fittedThreshold:null,conditionalAnchorBands,status:strict.length?'descriptive_only':'insufficient_strict_evidence',models:results,note:'Conditional scalar-model diagnostics only; no estimated threshold, probability, or statistical fit. Unknown route is not proof of HSP applicability; assumed approximate margin is not source precision.'};
}
return {validate,regime,evaluate};
});
