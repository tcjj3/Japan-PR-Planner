/* Finite design-space diagnostics, not approval probabilities or Bayesian posterior. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./feasible'),require('./calibration'));else root.JPPRDesign=factory(root.JPPRFeasible,root.JPPRCalibration)})(typeof globalThis!=='undefined'?globalThis:this,function(F,C){
'use strict';
const check=(v,m)=>{if(!v)throw Error(m)},num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const keys=['anchor','pensionMonthly','years','retirementAge','minAge','ageFloor','annualSavings'];
const candidateId=c=>c.model+'|'+keys.map(k=>c.parameters[k]).join('|');
function validate(d){check(d&&d.schemaVersion===1&&d.status==='research_design_not_observations'&&Number.isInteger(d.limit)&&num(d.limit,1,100),'Invalid design');let size=1;for(const [k,lo,hi] of [['ages',18,100],['pensions',0,1000],['assets',0,1e8],['incomeOffsets',-100000,100000],['households',1,6]]){const a=d[k];check(Array.isArray(a)&&a.length>0&&a.length<=30&&new Set(a).size===a.length&&a.every(x=>num(x,lo,hi))&&(k!=='households'||a.every(Number.isInteger)),'Invalid design axis '+k);size*=a.length}
 check(Array.isArray(d.structures)&&d.structures.length>0&&new Set(d.structures).size===d.structures.length&&d.structures.every(x=>['headcount','couple_only'].includes(x))&&size*d.structures.length<=30000,'Design too large');
 for(const [k,max] of [['age',20],['income',10000],['pension',100],['assets',1e6]])check(num(d.uncertainty?.[k],0,max),'Invalid uncertainty');return d}
const entropy=p=>p<=0||p>=1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p);
function pool(grid){return grid.candidates.filter(c=>c.status!=='conditional_tension')}
function prediction(s,c,q,u){
 const p=c.parameters,t=F.incomeTarget(s,q.household,q.structure,p),ageLo=Math.max(18,q.age-u.age),ageHi=Math.min(100,q.age+u.age);
 const lo=F.requirement(c.model,ageLo,Math.min(1000,q.pension+u.pension),p).required,hi=F.requirement(c.model,ageHi,Math.max(0,q.pension-u.pension),p).required;
 const il=Math.max(0,q.income-u.income),ih=q.income+u.income,al=Math.max(0,q.assets-u.assets),ah=q.assets+u.assets;
 return il>t&&al+1e-8>=hi?'yes':ih<=t||ah+1e-8<lo?'no':'unknown';
}
function score(s,candidates,q,u,weighting='model_equal'){
 check(['model_equal','grid_equal'].includes(weighting),'Invalid weighting');const groups={};
 for(const c of candidates){const g=groups[c.model]??(groups[c.model]={yes:0,no:0,unknown:0,total:0});g[prediction(s,c,q,u)]++;g.total++}
 const gs=Object.values(groups),n=candidates.length;let yes=0,no=0,unknown=0;
 for(const g of gs){const w=weighting==='model_equal'?1/gs.length:g.total/n;yes+=w*g.yes/g.total;no+=w*g.no/g.total;unknown+=w*g.unknown/g.total}
 // Worst-case entropy of binary partition under unresolved predictions. Equal weights are design conventions.
 const lower=Math.min(entropy(yes),entropy(yes+unknown)),upper=yes<=.5&&yes+unknown>=.5?1:Math.max(entropy(yes),entropy(yes+unknown));
 let cross=0,pairs=0;for(let i=0;i<gs.length;i++)for(let j=i+1;j<gs.length;j++){const a=gs[i],b=gs[j];cross+=(a.yes*b.no+a.no*b.yes)/(a.total*b.total);pairs++}
 return {scenario:q,groups,counts:{yes:gs.reduce((a,g)=>a+g.yes,0),no:gs.reduce((a,g)=>a+g.no,0),unknown:gs.reduce((a,g)=>a+g.unknown,0)},entropyLowerBits:lower,entropyUpperBits:upper,robustCrossModelDisagreement:pairs?cross/pairs:0,weighting};
}
function plan(s,c,db,reg,d,{weighting='model_equal',route='all'}={}){
 validate(d);check(['model_equal','grid_equal'].includes(weighting),'Invalid weighting');const results=[];let evaluated=0,excluded=0;
 for(const structure of d.structures){const g=F.grid(s,c,db,reg,{structure,route}),cs=pool(g);excluded+=g.candidates.length-cs.length;if(!cs.length)continue;
 for(const household of d.households){if(structure==='couple_only'&&household!==2)continue;const target=F.incomeTarget(s,household,structure,c.defaults);
 for(const age of d.ages)for(const pension of d.pensions)for(const assets of d.assets)for(const offset of d.incomeOffsets){
 const q={household,structure,age,pension,assets,income:Math.max(0,Math.round((target+offset)*100)/100)};
 results.push(score(s,cs,q,d.uncertainty,weighting));evaluated++;
 }}}
 results.sort((a,b)=>b.entropyLowerBits-a.entropyLowerBits||b.robustCrossModelDisagreement-a.robustCrossModelDisagreement||a.counts.unknown-b.counts.unknown||JSON.stringify(a.scenario).localeCompare(JSON.stringify(b.scenario)));
 return {status:'prospective_design_only',weighting,uncertainty:d.uncertainty,evaluated,excludedModelCountAcrossStructureRuns:excluded,officialThreshold:null,ranked:results.slice(0,d.limit),note:'Rank is robust binary split entropy of the chosen finite grid; no approval probability, no claim of sample availability. Equal model weights give each family equal total mass, grid weights give each point equal mass.'};
}
function scalarTargets(db,s){
 const r=C.evaluate(db,s,{household:1});const low=r.conditionalAnchorBands?.robust.lowerInclusive??null;
 return {status:'search_priority_only',strictCount:r.strictCount,exploratoryCount:r.exploratoryCount,reportedHighestRefusal:r.reportedHighestRefusal,reportedLowestApproval:r.reportedLowestApproval,conditionalRobustLower:low,tasks:[{id:'income_approval',stage:'income',priority:'current',need:'明确适用新收入规则、单身、许可、连续家庭税前收入与申请路线',query:'永住 許可 年収 単身 2026年10月 事例'},{id:'income_comparable_refusal',stage:'income',priority:'current',need:'独立事务所的收入不许可原始案例，披露连续收入与路线',query:'永住 不許可 年収 単身 2026年10月 行政書士 事例'},{id:'full_pension_assets',stage:'full',priority:'from_2027-04',need:'完整新指南申请，明确年龄、持续收入、预计年金、持续持有资产与决定理由',query:'永住 年金 補填資産 不許可 許可 事例'}]};
}
function compareGrids(before,after){
 const a=new Map(before.candidates.map(c=>[candidateId(c),c])),b=new Map(after.candidates.map(c=>[candidateId(c),c]));check(a.size===before.candidates.length&&b.size===after.candidates.length,'Duplicate grid point');
 const changes=[],added=[],removed=[];
 for(const [id,c] of a){if(!b.has(id)){removed.push(id);continue}const n=b.get(id);if(c.status!==n.status||JSON.stringify(c.diagnostics)!==JSON.stringify(n.diagnostics))changes.push({id,before:c.status,after:n.status,previousDiagnostics:c.diagnostics,currentDiagnostics:n.diagnostics})}
 for(const id of b.keys())if(!a.has(id))added.push(id);
 return {beforeCount:a.size,afterCount:b.size,beforeComparableCases:before.caseCount,afterComparableCases:after.caseCount,changed:changes.length,changes,added,removed,publication:'not_applied'};
}
return {validate,candidateId,prediction,score,plan,scalarTargets,compareGrids};
});
