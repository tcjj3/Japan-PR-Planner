/* Independent scenario feasibility; no legal classification or statistical fit. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./calibration'));else root.JPPRFeasible=factory(root.JPPRCalibration)})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
const check=(v,m)=>{if(!v)throw Error(m)},num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b,models=['fixed_capital','age_scaled','future_savings'];
const keys=(x,a)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>a.includes(k));
function params(p){check(keys(p,['anchor','pensionMonthly','years','retirementAge','minAge','ageFloor','annualSavings'])&&num(p.anchor,0,100000)&&num(p.pensionMonthly,0,1000)&&num(p.years,1,60)&&Number.isInteger(p.retirementAge)&&num(p.retirementAge,40,100)&&Number.isInteger(p.minAge)&&num(p.minAge,18,p.retirementAge-1)&&num(p.ageFloor,0,1)&&num(p.annualSavings,0,100000),'Invalid model parameters');return p}
function validateConfig(c){check(c&&c.schemaVersion===1&&c.status==='hypotheses_not_official'&&c.unit==='JPY_10000'&&JSON.stringify(c.models)===JSON.stringify(models),'Invalid model configuration');params(c.defaults);let n=1;for(const k of ['anchor','pensionMonthly','years','ageFloor','annualSavings']){const a=c.grid[k];check(Array.isArray(a)&&a.length>0&&a.length<=20&&new Set(a).size===a.length,'Invalid grid');for(const v of a)params({...c.defaults,[k]:v});n*=a.length}check(n<=10000,'Grid too large');return c}
function incomeTarget(s,h,structure,p){check(Number.isInteger(h)&&num(h,1,6)&&['headcount','couple_only'].includes(structure)&&(structure!=='couple_only'||h===2),'Invalid household scenario');const mean=structure==='couple_only'?s.additionalGroups.find(x=>x.label==='couple_only').mean:s.groups[h-1].mean;return p.anchor*mean/s.groups[0].mean}
function requirement(model,age,pension,p){params(p);check(models.includes(model)&&num(age,18,100)&&num(pension,0,1000),'Invalid pension or age');const annualGap=Math.max(0,p.pensionMonthly-pension)*12,capital=annualGap*p.years,weight=p.ageFloor+(1-p.ageFloor)*Math.min(1,Math.max(0,(age-p.minAge)/(p.retirementAge-p.minAge))),remaining=Math.max(0,p.retirementAge-age);
 const required=model==='fixed_capital'?capital:model==='age_scaled'?capital*weight:Math.max(0,capital-p.annualSavings*remaining);
 return {annualGap,capital,weight,remaining,required};
}
function scenario(s,c,input){validateConfig(c);const p=params({...c.defaults,...input.parameters}),{household,structure,age,income,pension,assets}=input;check(num(income,0,100000)&&num(assets,0,1e8),'Invalid income or assets');const target=incomeTarget(s,household,structure,p);
 return {status:'hypothetical_scenario_only',officialThreshold:null,parameters:p,incomeTarget:target,incomeMargin:income-target,models:models.map(id=>{const r=requirement(id,age,pension,p);return {id,...r,assetMargin:assets-r.required,incomeGate:income>target,pensionAssetGate:assets+1e-8>=r.required,feasible:income>target&&assets+1e-8>=r.required}})};
}
const range=(a,max)=>Array.isArray(a)&&a.length===2&&num(a[0],0,max)&&num(a[1],a[0],max);
function validateObservations(reg,db){
 C.validate(db);check(reg&&reg.schemaVersion===1&&typeof reg.asOf==='string'&&reg.asOf===db.asOf&&Array.isArray(reg.observations),'Invalid observation registry');
 const ids=new Set(),cases=new Map(db.cases.map(c=>[c.id,c])),sources=new Map(db.sources.map(s=>[s.id,s]));
 for(const o of reg.observations){const c=cases.get(o.caseId);check(keys(o,['caseId','age','income','pension','assets','incomeBasis','pensionBasis','assetBasis','attribution','evidenceNote'])&&c&&!ids.has(o.caseId)&&C.regime(c)==='full'&&c.route!=='unknown'&&c.route!=='spouse'&&c.household!==null&&c.household<=6&&sources.get(c.sourceId).type!=='self_report','Ineligible full-regime case');ids.add(o.caseId);
  check(range(o.age,100)&&o.age[0]>=18&&range(o.income,100000)&&range(o.pension,1000)&&range(o.assets,1e8)&&o.incomeBasis==='documented_household_gross_continuous'&&o.pensionBasis==='documented_household_monthly_projection'&&o.assetBasis==='documented_retained_financial_assets'&&typeof o.evidenceNote==='string'&&o.evidenceNote.trim().length>=20&&o.evidenceNote.length<=2000,'Incomplete comparable evidence');
  check(c.outcome==='approved'?o.attribution==='approval':c.reason==='income_reported'?o.attribution==='income':c.reason==='pension_assets_reported'?o.attribution==='pension_assets':c.reason==='economic_joint_reported'?o.attribution==='economic_joint':false,'Attribution mismatch');
 }return reg;
}
function classify(s,model,p,ob,ca,structure='headcount'){
 if(structure==='couple_only'&&ca.structure!=='couple_only')return 'not_comparable';
 const t=incomeTarget(s,ca.household,structure,p),lo=requirement(model,ob.age[0],ob.pension[1],p).required,hi=requirement(model,ob.age[1],ob.pension[0],p).required;
 const incomeAll=ob.income[0]>t,incomeNone=ob.income[1]<=t,assetAll=ob.assets[0]+1e-8>=hi,assetNone=ob.assets[1]+1e-8<lo;
 const all=ob.attribution==='income'?incomeAll:ob.attribution==='pension_assets'?assetAll:incomeAll&&assetAll;
 const none=ob.attribution==='income'?incomeNone:ob.attribution==='pension_assets'?assetNone:incomeNone||assetNone;
 return ca.outcome==='approved'?(all?'consistent':none?'tension':'ambiguous'):(none?'consistent':all?'tension':'ambiguous');
}
function grid(s,c,db,reg,{structure='headcount',route='all'}={}){
 validateConfig(c);validateObservations(reg,db);check(['headcount','couple_only'].includes(structure)&&['all','ordinary','hsp70','hsp80','jskip','other'].includes(route),'Invalid filter');
 const lookup=new Map(db.cases.map(x=>[x.id,x])),sourceMap=new Map(db.sources.map(x=>[x.id,x])),obs=reg.observations.filter(o=>{const x=lookup.get(o.caseId);return (route==='all'||x.route===route)&&(structure!=='couple_only'||x.structure==='couple_only')});
 const result=[];
 for(const model of models)for(const anchor of c.grid.anchor)for(const pensionMonthly of c.grid.pensionMonthly)for(const years of c.grid.years)
 for(const ageFloor of model==='age_scaled'?c.grid.ageFloor:[c.defaults.ageFloor])
 for(const annualSavings of model==='future_savings'?c.grid.annualSavings:[c.defaults.annualSavings]){
  const p={...c.defaults,anchor,pensionMonthly,years,ageFloor,annualSavings},diagnostics=obs.map(o=>({caseId:o.caseId,direction:classify(s,model,p,o,lookup.get(o.caseId),structure)}));
  result.push({model,parameters:p,diagnostics,status:!obs.length?'unconstrained':diagnostics.some(x=>x.direction==='tension')?'conditional_tension':diagnostics.some(x=>x.direction==='ambiguous')?'conditional_ambiguous':'conditionally_consistent'});
 }
 const counts=Object.fromEntries(['unconstrained','conditional_tension','conditional_ambiguous','conditionally_consistent'].map(k=>[k,result.filter(r=>r.status===k).length]));
 return {status:!obs.length?'no_comparable_full_cases':'conditional_grid_diagnostics',officialThreshold:null,fittedParameters:null,caseCount:obs.length,independentPublishers:new Set(obs.map(o=>sourceMap.get(lookup.get(o.caseId).sourceId).publisher)).size,excludedCases:db.cases.filter(c=>!obs.some(o=>o.caseId===c.id)).map(c=>({id:c.id,regime:C.regime(c),reason:C.regime(c)!=='full'?'not_full_guideline':'no_comparable_full_observation_or_filter'})),counts,candidates:result};
}
return {validateConfig,validateObservations,incomeTarget,requirement,scenario,classify,grid};
});
