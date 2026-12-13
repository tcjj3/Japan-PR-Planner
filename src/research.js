/* Research preview: separate from the v1.0 calculation engine. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.JPPRResearch=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const check=(x,m)=>{if(!x)throw Error(m)},num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
function validate(data,rules){
 check(data&&data.schemaVersion===1&&data.unit==='JPY_10000/year'&&data.incomeYear===data.surveyYear-1&&data.status==='official_numeric_values_verified'&&data.prScope.status==='administrative_source_not_disclosed','Invalid research evidence');
 check(Array.isArray(data.groups)&&data.groups.length===6&&data.groups.every((v,i)=>v.key==='h'+(i+1))&&Array.isArray(data.additionalGroups),'Invalid household groups');
 const rows=[...data.groups,...data.additionalGroups],ids=new Set();
 for(const r of rows){const k=r.key||r.label;check(typeof k==='string'&&!ids.has(k)&&num(r.mean,1,100000)&&num(r.standardError,0,r.mean)&&num(r.relativeStandardErrorPercent,0,100),'Invalid household observation');ids.add(k)}
 check(rules&&rules.schemaVersion===1&&rules.guideline.officialAgeFormula===null&&rules.guideline.officialPensionAmount===null&&rules.guideline.officialIncomeAmount===null&&rules.rules.find(x=>x.id==='amounts')?.status==='not_planned_for_publication','Invalid official disclosure status');
 return data;
}
function income(data,rules,{anchor=500,k=1.96}={}){
 validate(data,rules);check(num(anchor,0,100000)&&num(k,0,5),'Invalid scenario');const b=data.groups[0];check(b.mean-k*b.standardError>0,'Nonpositive reference denominator');
 return {anchor,k,multiplier:anchor/b.mean,incomeYear:data.incomeYear,officialThreshold:null,rangeType:'joint_corner_sensitivity_not_confidence_interval',rows:[...data.groups,...data.additionalGroups].map(r=>{
  const key=r.key||r.label,same=key==='h1',low=r.mean-k*r.standardError,high=r.mean+k*r.standardError;
  return {key,kind:r.key?'headcount':'structure_or_aggregate',mean:r.mean,standardError:r.standardError,meanRange:[low,high],planning:anchor*r.mean/b.mean,planningRange:same?[anchor,anchor]:[anchor*low/(b.mean+k*b.standardError),anchor*high/(b.mean-k*b.standardError)],fixedMultiplierRange:same?[anchor,anchor]:[anchor*low/b.mean,anchor*high/b.mean]};
 })};
}
function assets({age=34,retirementAge=65,retirementYears=30,annualGap=10,annualSavings=0,currentAssets=0,realRate=0}={}){
 check(Number.isInteger(age)&&num(age,18,100)&&Number.isInteger(retirementAge)&&num(retirementAge,18,100)&&Number.isInteger(retirementYears)&&num(retirementYears,1,60)&&num(annualGap,0,100000)&&num(annualSavings,0,100000)&&num(currentAssets,0,1e8)&&num(realRate,-.05,.1),'Invalid asset scenario');
 const years=Math.max(0,retirementAge-age),discount=1+realRate;
 // Retirement gap withdrawals at year end; saving contributions at year end, real terms.
 let retirementCapital=0;for(let i=1;i<=retirementYears;i++)retirementCapital+=annualGap/discount**i;
 let futureSavings=0;for(let i=0;i<years;i++)futureSavings+=annualSavings*discount**i;
 const requiredNow=Math.max(0,(retirementCapital-futureSavings)/discount**years),gapNow=Math.max(0,requiredNow-currentAssets);
 return {age,retirementAge,years,retirementYears,annualGap,annualSavings,realRate,currentAssets,retirementCapital,futureSavings,requiredNow,gapNow,officialRequiredAssets:null,status:'independent_financial_planning_scenario'};
}
return {validate,income,assets};
});
