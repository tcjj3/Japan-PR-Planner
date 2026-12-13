/* v1.2 development: deterministic, bounded salary-mix optimizer; no DOM or I/O. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine'));else root.JPPROptimizer=factory(root.JPPR)})(typeof globalThis!=='undefined'?globalThis:this,function(E){
'use strict';
const eps=1e-8,ok=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
function optimizeSalary(d,snapshot,options={},netAt=()=>null){
 const r=E.calc(d,snapshot),a=d.personal,p=d.policy,s=d.scenario,g=a.salary+a.bonus;
 const lo=options.minPercent??0,hi=options.maxPercent??60,step=options.stepPercent??0.1,years=options.savingYears??30,expense=options.monthlyExpense??null;
 const mode=options.target??'historical',counts=[...new Set(options.counts??[1,2,3])].sort((a,b)=>a-b);
 if(!ok(lo,0,100)||!ok(hi,lo,100)||!ok(step,.01,10)||!Number.isInteger(years)||!ok(years,0,80)||expense!==null&&!ok(expense,0,10000)||!['historical','policy'].includes(mode)||!counts.length||!counts.every(n=>Number.isInteger(n)&&ok(n,0,3))||typeof netAt!=='function')throw Error('优化参数无效');
 if(g>10000)throw Error('薪酬优化暂支持主年薪不超过10000万');
 const target=mode==='historical'?p.target*12:r.policyAnnual, floor=mode==='historical'?r.inc:r.referenceGross, fixed=r.actual-r.acc1*p.rate;
 const incomeMet=r.gross+eps>=floor, actualRatio=g?100*a.bonus/g:0;
 const wageCache=new Map();
 function evaluate(bonus,count){
  const salary=g-bonus;
  let wage=wageCache.get(salary);
  if(wage===undefined){wage=E.accumulated(salary,0,0,a.workYears,p,a.capMode,a.startMonth,snapshot);wageCache.set(salary,wage)}
  const cumulative=wage+E.standard(0,bonus,count,p)*a.workYears;
  const annual=fixed+cumulative*p.rate, gap=Math.max(0,target-annual), rawAsset=gap*s.assetYears, asset=rawAsset*(1+s.buffer/100), remaining=Math.max(0,asset-s.assets);
  const saving=years?remaining/years:remaining<=eps?0:null;
  const val=netAt(salary,bonus,count),net=typeof val==='number'&&Number.isFinite(val)&&val>=0?val:null;
  const afterSaving=net===null||saving===null?null:net-saving;
  const surplus=afterSaving===null||expense===null?null:afterSaving-expense*12;
  return {gross:g,salary,bonus,percent:g?100*bonus/g:0,count,cumulative,monthlyPension:annual/12,monthlyGap:gap/12,rawAsset,asset,remaining,requiredSaving:saving,net,afterSaving,surplus,incomeMet,feasible:surplus!==null&&incomeMet&&surplus>=-eps};
 }
 const actual=evaluate(a.bonus,a.bonusCount),rows=[];
 // A regular ratio grid plus exact pension bonus rounding and salary-cap breakpoints.
 // Tax optima are sampled, not a claim of a continuous global optimum.
 for(const count of counts){
  const bonuses=new Set();
  const add=b=>{if(!Number.isFinite(b)||b<0||b>g||b>100000||g-b>100000||(!count&&b>0))return;const ratio=g?100*b/g:0;if(ratio<lo-eps||ratio>hi+eps)return;bonuses.add(b)};
  if(g===0||count===0){add(0)}else{
   add(g*lo/100);add(g*hi/100);
   for(let i=0;i<=Math.floor((hi-lo)/step+eps);i++)add(g*(lo+i*step)/100);
   add(a.bonus);
   // Standard bonus rounds per month to 0.1万; search each step up to its cap.
   // Cap the explicit breakpoint sweep for custom extreme policy values.
   const maxK=Math.min(5000,Math.ceil(p.bonusCap*10-eps),Math.floor(g/count*10+eps));
   for(let k=0;k<=maxK;k++)add(k*count/10);
   const caps=a.capMode?snapshot.rules.capSchedule.map(x=>x.cap):[p.cap];
   for(const cap of caps)add(g-12*cap);
  }
  for(const bonus of bonuses)rows.push(evaluate(bonus,count));
 }
 // Deterministic tie break: smallest deviation from the current ratio, then month count.
 const tie=(a,b)=>Math.abs(a.percent-actualRatio)-Math.abs(b.percent-actualRatio)||Math.abs(a.count-d.personal.bonusCount)-Math.abs(b.count-d.personal.bonusCount)||a.count-b.count||a.percent-b.percent;
 const bestBy=(field,highest=true,filter=()=>true)=>{let best=null;for(const row of rows){const v=row[field];if(v===null||!filter(row))continue;if(!best||(highest?v-best[field]:best[field]-v)>eps||Math.abs(v-best[field])<=eps&&tie(row,best)<0)best=row}return best};
 const bestPension=bestBy('monthlyPension'),bestNet=bestBy('net'),bestCash=bestBy('afterSaving'),bestFeasible=bestBy('afterSaving',true,x=>x.feasible);
 // Two-objective nondominated sampled frontier: higher pension and higher net.
 const sorted=rows.filter(x=>x.net!==null).sort((a,b)=>b.monthlyPension-a.monthlyPension||b.net-a.net||tie(a,b));
 const frontier=[];let maxNet=-Infinity;
 for(const row of sorted){if(row.net>maxNet+eps){frontier.push(row);maxNet=row.net}}
 return {actual,bestPension,bestNet,bestCash,bestFeasible,frontier,count:rows.length,taxSupported:sorted.length,target:target/12,incomeFloor:floor,householdGross:r.gross,years,expense,range:{lo,hi,step,counts},sampled:true};
}
return {optimizeSalary};
});
