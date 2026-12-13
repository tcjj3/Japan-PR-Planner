/* v1.2 development: deterministic, bounded salary-mix optimizer; no DOM or I/O. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine'),require('./decision'));else root.JPPROptimizer=factory(root.JPPR,root.JPPRDecision)})(typeof globalThis!=='undefined'?globalThis:this,function(E,D){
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

// Fixed household gross: allocate income between adults, holding each salary mix fixed.
// Secondary pension years may be an explicit prospective assumption; base years stay fixed.
function optimizeAllocation(d,snapshot,options={},netAt=()=>null){
 const r=E.calc(d,snapshot),a=d.personal,p=d.policy,s=d.scenario,total=r.gross,has2=a.adultCount===2;
 const currentMain=a.salary+a.bonus,currentSecond=has2?a.salary2+a.bonus2:0;
 const minMain=options.minMain??0,minSecond=options.minSecond??0,maxSecond=options.maxSecond??total,step=options.step??10;
 const secondYears=options.secondYears??(a.workYears2||p.refYears),savingYears=options.savingYears??30,expense=options.monthlyExpense??null,extra=options.dualExpense??0;
 const mode=options.target??'historical',secondMode=options.secondMode??'free';
 const mainRatio=currentMain?a.bonus/currentMain:s.refBonusPercent/100,mainCount=currentMain?a.bonusCount:s.refBonusCount;
 const secondRatio=options.secondPercent===undefined?(currentSecond?a.bonus2/currentSecond:s.refBonusPercent/100):options.secondPercent/100;
 const secondCount=options.secondCount??(currentSecond?a.bonusCount2:s.refBonusCount);
 if(!ok(total,0,10000)||!ok(minMain,0,10000)||!ok(minSecond,0,10000)||!ok(maxSecond,minSecond,10000)||!ok(step,1,1000)||!Number.isInteger(secondYears)||!ok(secondYears,0,80)||!Number.isInteger(savingYears)||!ok(savingYears,0,80)||expense!==null&&!ok(expense,0,10000)||!ok(extra,0,10000)||!ok(secondRatio,0,1)||!Number.isInteger(secondCount)||!ok(secondCount,0,3)||secondRatio>0&&!secondCount||!['historical','policy'].includes(mode)||!['free','none','fixed'].includes(secondMode)||typeof netAt!=='function')throw Error('收入分配参数无效（家庭总收入上限10000万）');
 const target=mode==='historical'?p.target*12:r.policyAnnual,floor=mode==='historical'?r.inc:r.referenceGross,base=r.actual-(r.acc1+r.acc2)*p.rate;
 const incomeMet=total+eps>=floor;
 function evaluate(main,second,actual=false){
  const b1=actual?a.bonus:main*mainRatio,b2=actual?a.bonus2:second*secondRatio;
  const n1=actual?a.bonusCount:mainCount,n2=actual?a.bonusCount2:secondCount;
  const y2=actual?a.workYears2:second>0?secondYears:0;
  const personal={salary:main-b1,bonus:b1,bonusCount:n1,salary2:second-b2,bonus2:b2,bonusCount2:n2,workYears2:y2};
  const acc1=E.accumulated(personal.salary,b1,n1,a.workYears,p,a.capMode,a.startMonth,snapshot);
  const acc2=has2?E.accumulated(personal.salary2,b2,n2,y2,p,a.capMode,a.startMonth2,snapshot):0;
  const annual=base+(acc1+acc2)*p.rate,gap=Math.max(0,target-annual),rawAsset=gap*s.assetYears,asset=rawAsset*(1+s.buffer/100),remaining=Math.max(0,asset-s.assets);
  const requiredSaving=savingYears?remaining/savingYears:remaining<=eps?0:null;
  const v=netAt(personal),net=typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
  const dual=main>0&&second>0,cost=dual?extra*12:0,afterSaving=net===null||requiredSaving===null?null:net-requiredSaving-cost;
  const surplus=afterSaving===null||expense===null?null:afterSaving-expense*12;
  const meetsAllocation=main+eps>=minMain&&second+eps>=minSecond&&second<=maxSecond+eps&&(secondMode==='free'||secondMode==='none'&&second===0||secondMode==='fixed'&&Math.abs(second-currentSecond)<=eps);
  return {main,second,household:total,personal,monthlyPension:annual/12,monthlyGap:gap/12,rawAsset,asset,remaining,requiredSaving,net,extraCost:cost,afterSaving,surplus,incomeMet,meetsAllocation,feasible:surplus!==null&&incomeMet&&meetsAllocation&&surplus>=-eps};
 }
 const actual=evaluate(currentMain,currentSecond,true),rows=[],values=new Set();
 let low=minSecond,high=Math.min(maxSecond,total-minMain);
 if(!has2||secondMode==='none'){low=Math.max(low,0);high=Math.min(high,0)}
 if(secondMode==='fixed'){low=Math.max(low,currentSecond);high=Math.min(high,currentSecond)}
 const add=v=>{if(Number.isFinite(v)&&v>=0&&v<=total&&v>=low-eps&&v<=high+eps)values.add(v)};
 if(low<=high){add(low);add(high);add(currentSecond);add(total/2);add(0);
  for(let n=Math.ceil(low/step);n*step<=high+eps;n++)add(n*step);
  for(const cap of (a.capMode?snapshot.rules.capSchedule.map(x=>x.cap):[p.cap])){
   if(mainRatio<1)add(total-12*cap/(1-mainRatio));if(secondRatio<1)add(12*cap/(1-secondRatio));
  }
  if(mainRatio>0)add(total-p.bonusCap*mainCount/mainRatio);if(secondRatio>0)add(p.bonusCap*secondCount/secondRatio);
 }
 for(const second of values){const z=evaluate(total-second,second);if(z.meetsAllocation)rows.push(z)}
 const tie=(a,b)=>Math.abs(a.second-currentSecond)-Math.abs(b.second-currentSecond)||a.second-b.second;
 function bestBy(field,highest=true,filter=()=>true){let best=null;for(const z of rows){if(z[field]===null||!filter(z))continue;if(!best||(highest?z[field]-best[field]:best[field]-z[field])>eps||Math.abs(z[field]-best[field])<=eps&&tie(z,best)<0)best=z}return best}
 const sorted=rows.filter(z=>z.net!==null).sort((a,b)=>b.monthlyPension-a.monthlyPension||b.net-a.net||tie(a,b)),frontier=[];let maxNet=-Infinity;
 for(const z of sorted)if(z.net>maxNet+eps){frontier.push(z);maxNet=z.net}
 const examples=[actual,...[0,.25,.5,.75,1].map(x=>total*x).filter(v=>v>=low-eps&&v<=high+eps&&v>=0&&v<=total).map(v=>evaluate(total-v,v))];
 return {actual,bestPension:bestBy('monthlyPension'),bestNet:bestBy('net'),bestCash:bestBy('afterSaving'),bestFeasible:bestBy('afterSaving',true,z=>z.feasible),leastSecond:bestBy('second',false,z=>z.feasible),frontier,examples,count:rows.length,taxSupported:sorted.length,target:target/12,incomeFloor:floor,total,secondYears,secondRatio,secondCount,mainRatio,mainCount,savingYears,expense,extra,has2,range:{low,high,step},sampled:true};
}


// Finite counterfactual changes, not a ranking of incomparable life costs.
// Assets are retirement reserves in the existing static model, not income or pension rights.
function substitutionAnalysis(d,snapshot,options={},netAt=()=>null){
 const r=E.calc(d,snapshot),a=d.personal,p=d.policy,s=d.scenario,has2=a.adultCount===2;
 const main=a.salary+a.bonus,second=has2?a.salary2+a.bonus2:0;
 const raise=options.raise??100,secondRaise=options.secondRaise??100,extension=options.extension??1,deposit=options.deposit??100,wanted=options.assetReduction??100;
 const years=options.savingYears??30,expense=options.monthlyExpense??null,extra=options.dualExpense??0;
 const mode=options.target??'historical',maxMain=options.maxMain??10000;
 const secondMode=options.secondMode??'free',minMain=options.minMain??0,minSecond=options.minSecond??0,maxSecond=options.maxSecond??10000;
 const secondYears=options.secondYears??(a.workYears2||p.refYears),ratio2=options.secondPercent===undefined?(second?a.bonus2/second:s.refBonusPercent/100):options.secondPercent/100,n2=options.secondCount??(second?a.bonusCount2:s.refBonusCount);
 if(![raise,secondRaise,deposit,wanted].every(v=>ok(v,0,10000))||!Number.isInteger(extension)||!ok(extension,0,80)||!Number.isInteger(years)||!ok(years,0,80)||expense!==null&&!ok(expense,0,10000)||!ok(extra,0,10000)||!ok(maxMain,main,10000)||!ok(minMain,0,10000)||!ok(minSecond,0,10000)||!ok(maxSecond,minSecond,10000)||!Number.isInteger(secondYears)||!ok(secondYears,0,80)||!ok(ratio2,0,1)||!Number.isInteger(n2)||!ok(n2,0,3)||ratio2>0&&!n2||!['historical','policy'].includes(mode)||!['none','fixed','free'].includes(secondMode)||typeof netAt!=='function')throw Error('替代效率分析参数无效（主年薪上限10000万）');
 const ratio=main?a.bonus/main:s.refBonusPercent/100,n1=main?a.bonusCount:s.refBonusCount;
 const target=mode==='historical'?p.target*12:r.policyAnnual,floor=mode==='historical'?r.inc:r.referenceGross;
 const base=r.actual-(r.acc1+r.acc2)*p.rate,factor=s.assetYears*(1+s.buffer/100);
 function measure(person,assets=s.assets,withNet=true){
  const x={...a,...person},g1=x.salary+x.bonus,g2=has2?x.salary2+x.bonus2:0;
  const annual=base+p.rate*(E.accumulated(x.salary,x.bonus,x.bonusCount,x.workYears,p,x.capMode,x.startMonth,snapshot)+(has2?E.accumulated(x.salary2,x.bonus2,x.bonusCount2,x.workYears2,p,x.capMode,x.startMonth2,snapshot):0));
  const gap=Math.max(0,target-annual),asset=gap*factor,remaining=Math.max(0,asset-assets),saving=years?remaining/years:remaining<=eps?0:null;
  const v=withNet?netAt(x):null,net=typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
  const extraCost=g1>0&&g2>0?extra*12:0,afterSaving=net===null||saving===null?null:net-extraCost-saving;
  const surplus=afterSaving===null||expense===null?null:afterSaving-expense*12;
  return {main:g1,second:g2,gross:g1+g2,personal:x,assets,monthlyPension:annual/12,monthlyGap:gap/12,asset,remaining,saving,net,extraCost,afterSaving,surplus,feasible:surplus!==null&&g1+g2+eps>=floor&&surplus>=-eps};
 }
 const actual=measure({}),rows=[];
 const delta=(x,y)=>x===null||y===null?null:x-y;
 function compare(key,label,z){
  if(!z)return;
  const grossDelta=z.gross-actual.gross,assetReduction=actual.asset-z.asset,remainingReduction=actual.remaining-z.remaining,monthlyGain=z.monthlyPension-actual.monthlyPension;
  rows.push({key,label,...z,grossDelta,monthlyGain,assetReduction,remainingReduction,addedAssets:z.assets-actual.assets,annualSavingReduction:delta(actual.saving,z.saving),netDelta:delta(z.net,actual.net),cashDelta:delta(z.afterSaving,actual.afterSaving),assetReductionPerAnnualGross:grossDelta>eps?assetReduction/grossDelta:null,monthlyPensionYenPerAnnualGross:grossDelta>eps?monthlyGain*10000/grossDelta:null});
 }
 const mainAt=(g,withNet=true)=>measure({salary:g*(1-ratio),bonus:g*ratio,bonusCount:n1},s.assets,withNet);
 if(main+raise<=maxMain)compare('raise','主年薪增加',mainAt(main+raise));
 const mix=options.salaryCandidate;if(mix)compare('mix','第08区年金最高薪酬结构',measure({salary:mix.salary,bonus:mix.bonus,bonusCount:mix.count}));
 const allocation=options.allocationCandidate;if(allocation)compare('allocation','第09区年金最高收入分配',measure(allocation.personal));
 if(has2&&secondMode==='free'&&main+eps>=minMain&&second+secondRaise>=minSecond-eps&&second+secondRaise<=maxSecond+eps&&second+secondRaise<=10000&&secondRaise>0){
  const g=second+secondRaise;compare('second','保持主收入，增加副收入',measure({salary2:g*(1-ratio2),bonus2:g*ratio2,bonusCount2:n2,workYears2:secondYears}));
 }
 if(a.workYears+extension<=80)compare('years','延长主收入厚生年金参保',measure({workYears:a.workYears+extension}));
 compare('deposit','额外投入已有资产（不增加年金）',measure({},s.assets+deposit));
 // Inverse of monotone remaining reserve at fixed main salary mix. No tax assumption
 // is needed for the pension inverse; a separate cash-flow status is reported.
 const goal=Math.max(0,actual.remaining-wanted);
 let required=null,status='unreachable';
 if(wanted>actual.remaining+eps)status='exceeds_remaining';
 else if(wanted<=eps){required=actual;status='already_met'}
 else if(mainAt(maxMain,false).remaining<=goal+eps){
  let lo=main,hi=maxMain;for(let i=0;i<65;i++){const mid=(lo+hi)/2;if(mainAt(mid,false).remaining<=goal+eps)hi=mid;else lo=mid}
  const gross=Math.min(maxMain,Math.ceil(hi*10000-1e-8)/10000);required=mainAt(gross);status=required.remaining<=goal+eps?'reachable':'unreachable';if(status!=='reachable')required=null;
 }
 const inverse={status,wanted,goal,required,raise:required?Math.max(0,required.main-main):null,savingAlternative:years?wanted/years:wanted<=eps?0:null,maxReduction:actual.remaining-mainAt(maxMain,false).remaining};
 return {actual,rows,inverse,target:target/12,incomeFloor:floor,years,expense,extra,raise,secondRaise,extension,deposit,mode};
}


// Joint search across a bounded Cartesian grid. All objectives have explicit directions.
// No extra asset is assumed unless the caller allocates an available asset budget.

// Immigration constraints use the existing versioned technical HSP score table.
// A route check is a scenario-level points/income screen, not residence approval.
function immigrationConstraint(snapshot,config,data){
 if(config===undefined||config===null)return null;
 if(!data||!data.hsp||!['none','hsp70','hsp80','jskip'].includes(config.route))throw Error('移民路径参数无效');
 const d=D.defaults(snapshot);d.profile={...config.profile};d.policy={...config.policy};D.validate(d,data);
 const profile=d.profile,policy=d.policy,route=config.route;
 const h70=D.required(profile,policy,data,70),h80=D.required(profile,policy,data,80);
 const jskip=['master','doctor'].includes(profile.education)||profile.experience>=data.hsp.jskipYears?data.hsp.jskipSalary:null;
 const required=route==='hsp70'?h70:route==='hsp80'?h80:route==='jskip'?jskip:0;
 function evaluate(gross){
  const score=D.score(profile,gross,policy,data),jskipMet=jskip!==null&&gross>=jskip;
  const meets=route==='none'||route==='hsp70'&&score.hsp70||route==='hsp80'&&score.hsp80||route==='jskip'&&jskipMet;
  return {...score,route,required,mainGross:gross,jskip:jskipMet,meets};
 }
 return {route,profile,policy,required,h70,h80,jskip,asOf:data.asOf,evaluate};
}


// Each stress is a deterministic counterfactual, not an event probability.
// Income shocks are sustained over the modeled horizon; interruption changes
// earnings-pension duration only. Basic pension and saving horizon stay fixed.
function stressScenarios(config={},immigration=null){
 const keys=['income','spouse','interruption','expense','retirement','policy'];
 const enabled=[...new Set(config.enabled??[])],incomeLoss=config.incomeLoss??20,interruption=config.interruption??3,expenseRise=config.expenseRise??20,retirementExtra=config.retirementExtra??10,policyShift=config.policyShift??100;
 if(!enabled.every(k=>keys.includes(k))||!ok(incomeLoss,0,100)||!Number.isInteger(interruption)||!ok(interruption,0,80)||!ok(expenseRise,0,1000)||!Number.isInteger(retirementExtra)||!ok(retirementExtra,0,80)||!Number.isInteger(policyShift)||!ok(policyShift,0,500)||config.combined!==undefined&&typeof config.combined!=='boolean')throw Error('压力测试参数无效');
 if(enabled.includes('policy')&&(!immigration||!['hsp70','hsp80'].includes(immigration.route)))throw Error('HSP政策压力需要启用HSP70或HSP80路径');
 const scenarios=enabled.map(k=>({id:k,keys:[k]}));
 if(config.combined&&enabled.length>1)scenarios.push({id:'combined',keys:[...enabled]});
 return {scenarios,incomeLoss,interruption,expenseRise,retirementExtra,policyShift,combined:!!config.combined};
}

function optimizeJoint(d,snapshot,options={},netAt=()=>null){
 const r=E.calc(d,snapshot),a=d.personal,p=d.policy,s=d.scenario,has2=a.adultCount===2;
 const currentMain=a.salary+a.bonus,currentSecond=has2?a.salary2+a.bonus2:0;
 const mode=options.target??'historical',floor=mode==='historical'?r.inc:r.referenceGross,target=mode==='historical'?p.target*12:r.policyAnnual;
 const immigration=immigrationConstraint(snapshot,options.immigration,options.immigrationData),routeFloor=immigration?.required??0;
 const stress=stressScenarios(options.stress,immigration);
 const stressedImmigration=stress.scenarios.some(z=>z.keys.includes('policy'))?immigrationConstraint(snapshot,{route:immigration.route,profile:immigration.profile,policy:{mode:'hypothetical_shift',salaryShift:Math.min(500,(immigration.policy.mode==='hypothetical_shift'?immigration.policy.salaryShift:0)+stress.policyShift)}},options.immigrationData):null;
 if(stressedImmigration&&immigration.policy.mode==='hypothetical_shift'&&immigration.policy.salaryShift+stress.policyShift>500)throw Error('基准与压力政策累计上移不得超过500万');
 const stressedFloor=stressedImmigration?Math.max(immigration.evaluate(0).floor,stressedImmigration.evaluate(0).floor):0;
 const stressMainAnchors=[routeFloor,stressedImmigration?Math.max(stressedFloor,stressedImmigration.required??0):0];
 if(stress.scenarios.some(z=>z.keys.includes('income'))&&stress.incomeLoss<100){for(const v of [...stressMainAnchors,floor])stressMainAnchors.push(v/(1-stress.incomeLoss/100))}
 const defaultFloor=Math.max(floor,routeFloor);
 const minGross=options.minGross??defaultFloor,grossStep=options.grossStep??50,splitStep=options.splitStep??100;
 const mainMin=options.minMain??0,secondMin=options.minSecond??0,secondMax=options.maxSecond??10000,secondMode=options.secondMode??'free';
 const mandatorySecond=secondMode==='fixed'?currentSecond:secondMode==='none'||!has2?0:secondMin;
 const anchorMax=Math.max(mainMin,...stressMainAnchors)+mandatorySecond;
 const maxGross=options.maxGross??Math.min(10000,Math.max(r.gross,minGross+300,anchorMax));
 const lo=options.minPercent??0,hi=options.maxPercent??60,lo2=options.minSecondPercent??0,hi2=options.maxSecondPercent??60,ratioStep=options.ratioStep??20;
 const ratio1=currentMain?a.bonus/currentMain*100:s.refBonusPercent,ratio2=currentSecond?a.bonus2/currentSecond*100:s.refBonusPercent;
 const counts=[...new Set(options.counts??[a.bonusCount])],count2=options.secondCount??(currentSecond?a.bonusCount2:s.refBonusCount);
 const mainExtension=options.mainExtension??0,secondYears=options.secondYears??(a.workYears2||p.refYears),secondExtension=options.secondExtension??0;
 const assetBudget=options.assetBudget??0,assetStep=options.assetStep??100,savingYears=options.savingYears??30,expense=options.monthlyExpense??null,extra=options.dualExpense??0;
 const limit=options.candidateLimit??12000;
 if(!['historical','policy'].includes(mode)||!['free','none','fixed'].includes(secondMode)||!ok(minGross,0,10000)||!ok(maxGross,minGross,10000)||!ok(grossStep,1,1000)||!ok(splitStep,1,1000)||!ok(mainMin,0,10000)||!ok(secondMin,0,10000)||!ok(secondMax,secondMin,10000)||!ok(lo,0,100)||!ok(hi,lo,100)||!ok(lo2,0,100)||!ok(hi2,lo2,100)||!ok(ratioStep,1,100)||!counts.length||!counts.every(n=>Number.isInteger(n)&&ok(n,0,3))||!Number.isInteger(count2)||!ok(count2,0,3)||![mainExtension,secondYears,secondExtension,savingYears].every(n=>Number.isInteger(n)&&ok(n,0,80))||a.workYears+mainExtension>80||secondYears+secondExtension>80||!ok(assetBudget,0,Math.min(10000,100000000-s.assets))||!ok(assetStep,1,10000)||expense!==null&&!ok(expense,0,10000)||!ok(extra,0,10000)||!Number.isInteger(limit)||!ok(limit,1,12000)||typeof netAt!=='function')throw Error('联合优化参数无效，请检查范围、参保年数与搜索步长');
 function grid(low,high,step,anchors=[]){
  if(low>high)return [];
  const set=new Set([low,high]);for(let i=0;i<=Math.floor((high-low)/step+eps);i++)set.add(Math.min(high,low+i*step));
  for(const v of anchors)if(v>=low&&v<=high)set.add(v);
  return [...set].sort((a,b)=>a-b).filter((v,i,arr)=>!i||v-arr[i-1]>eps);
 }
 const incomes=grid(minGross,maxGross,grossStep,[r.gross,floor,r.combined,mainMin+mandatorySecond,...stressMainAnchors.flatMap(v=>[v,v+secondMin,v+currentSecond])]),assets=grid(0,assetBudget,assetStep),ys1=grid(a.workYears,a.workYears+mainExtension,1),ys2=grid(secondYears,secondYears+secondExtension,1,[a.workYears2]);
 const ratios1=grid(lo,hi,ratioStep,[ratio1]),ratios2=grid(lo2,hi2,ratioStep,[ratio2,options.secondPercent??ratio2]);
 const base=r.actual-(r.acc1+r.acc2)*p.rate,factor=s.assetYears*(1+s.buffer/100);
 // Add exact rounded bonus at salary-cap transitions; a coarse ratio grid alone
 // can miss an otherwise attainable pension because bonuses round per month.
 function mixes(g,ratios,months,low,high){
  if(g<=eps)return [[0,months[0]]];
  return months.flatMap(n=>{
   if(!n)return low===0?[[0,0]]:[];
   const values=[...ratios],unit=n/10;
   const caps=a.capMode?snapshot.rules.capSchedule.map(x=>x.cap):[p.cap];
   for(const cap of caps){const bonus=Math.ceil(Math.max(0,g-cap*12)/unit-1e-8)*unit;values.push(bonus/g*100)}
   values.push(n*p.bonusCap/g*100);
   return values.filter(v=>v>=low-eps&&v<=high+eps&&v>=0&&v<=100).sort((a,b)=>a-b).filter((v,i,all)=>!i||v-all[i-1]>eps).map(v=>[v,n]);
  });
 }
 // Construct candidate blocks and count their exact Cartesian size before evaluation.
 const blocks=[];let count=0;
 for(const gross of incomes){
  let low=secondMin,high=Math.min(secondMax,gross-mainMin);
  if(!has2||secondMode==='none'){low=Math.max(low,0);high=Math.min(high,0)}
  if(secondMode==='fixed'){low=Math.max(low,currentSecond);high=Math.min(high,currentSecond)}
  for(const second of grid(low,high,splitStep,[currentSecond,gross/2,0,...stressMainAnchors.map(v=>gross-v)])){
   const main=gross-second;
   const mixes1=main>eps?mixes(main,ratios1,counts,lo,hi):[[0,a.bonusCount]];
   const mixes2=second>eps?mixes(second,ratios2,[count2],lo2,hi2):[[0,a.bonusCount2]];
   const y1=main>eps?ys1:[0],y2=second>eps?ys2:[0];
   const size=mixes1.length*mixes2.length*y1.length*y2.length*assets.length;
   count+=size;if(count>limit)throw Error('联合候选超过 '+limit+' 个；缩小范围或增大步长后重试（未截断搜索）');
   if(size)blocks.push({gross,main,second,mixes1,mixes2,y1,y2});
  }
 }
 const cache=new Map(),netCache=new Map(),immigrationCache=new Map();
 function acc(salary,bonus,n,y,start){
  const key=JSON.stringify([salary,bonus,n,y,start]);if(!cache.has(key))cache.set(key,E.accumulated(salary,bonus,n,y,p,a.capMode,start,snapshot));return cache.get(key);
 }
 function measure(gross,main,second,r1,n1,r2,n2,y1,y2,addedAssets,actual=false){
  const bonus=actual?a.bonus:main*r1/100,bonus2=actual?a.bonus2:second*r2/100;
  const personal={...a,salary:main-bonus,bonus,bonusCount:n1,workYears:y1,salary2:second-bonus2,bonus2,bonusCount2:n2,workYears2:y2};
  const annual=base+p.rate*(acc(personal.salary,bonus,n1,y1,a.startMonth)+(has2?acc(personal.salary2,bonus2,n2,y2,a.startMonth2):0));
  const gap=Math.max(0,target-annual),asset=gap*factor,remaining=Math.max(0,asset-s.assets-addedAssets),saving=savingYears?remaining/savingYears:remaining<=eps?0:null;
  const key=JSON.stringify([personal.salary,bonus,n1,personal.salary2,bonus2,n2]);if(!netCache.has(key)){const v=netAt(personal);netCache.set(key,typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null)}
  const net=netCache.get(key),extraCost=main>0&&second>0?extra*12:0,afterSaving=net===null||saving===null?null:net-extraCost-saving;
  const surplus=afterSaving===null||expense===null?null:afterSaving-expense*12;
  const incomeMet=gross+eps>=floor;
  if(immigration&&!immigrationCache.has(main))immigrationCache.set(main,immigration.evaluate(main));
  const route=immigration?immigrationCache.get(main):null;
  const status=route&&!route.meets?'immigration_unmet':!incomeMet?'below_income_floor':saving===null?'zero_saving_term':net===null?'tax_unknown':afterSaving<-eps?'cash_short':expense===null?'conditional':surplus>=-eps?'feasible':'cash_short';
  return {gross,main,second,personal,ratio1:r1,ratio2:r2,addedAssets,assets:s.assets+addedAssets,monthlyPension:annual/12,monthlyGap:gap/12,asset,remaining,saving,net,extraCost,afterSaving,surplus,status,immigration:route};
 }
 function assess(z){
  const results=stress.scenarios.map(sc=>{
   const k=sc.keys,x={...z.personal};
   if(k.includes('income')){x.salary*=1-stress.incomeLoss/100;x.bonus*=1-stress.incomeLoss/100}
   if(k.includes('spouse')){x.salary2=0;x.bonus2=0;x.workYears2=0}
   if(k.includes('interruption')){x.workYears=Math.max(0,x.workYears-stress.interruption);x.workYears2=Math.max(0,x.workYears2-stress.interruption)}
   const main=x.salary+x.bonus,second=has2?x.salary2+x.bonus2:0,gross=main+second;
   const annual=base+p.rate*(acc(x.salary,x.bonus,x.bonusCount,x.workYears,x.startMonth)+(has2?acc(x.salary2,x.bonus2,x.bonusCount2,x.workYears2,x.startMonth2):0));
   const gap=Math.max(0,target-annual),retirementYears=s.assetYears+(k.includes('retirement')?stress.retirementExtra:0),asset=gap*retirementYears*(1+s.buffer/100),remaining=Math.max(0,asset-z.assets);
   const saving=savingYears?remaining/savingYears:remaining<=eps?0:null;
   const key=JSON.stringify([x.salary,x.bonus,x.bonusCount,x.salary2,x.bonus2,x.bonusCount2]);if(!netCache.has(key)){const v=netAt(x);netCache.set(key,typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null)}
   const net=netCache.get(key),cost=main>0&&second>0?extra*12:0,mult=k.includes('expense')?1+stress.expenseRise/100:1;
   const afterSaving=net===null||saving===null?null:net-cost*mult-saving;
   const surplus=afterSaving===null||expense===null?null:afterSaving-expense*12*mult;
   const route=k.includes('policy')?stressedImmigration.evaluate(main):immigration?immigration.evaluate(main):null;
   const routeMet=!route||route.meets&&(!k.includes('policy')||main>=stressedFloor);
   const failures=[];
   if(!routeMet)failures.push('immigration_unmet');if(gross+eps<floor)failures.push('below_income_floor');
   if(saving===null)failures.push('zero_saving_term');if(afterSaving!==null&&(afterSaving<-eps||surplus!==null&&surplus<-eps))failures.push('cash_short');
   const status=failures.length?'fail':net===null?'unknown':expense===null?'conditional':'pass';
   return {id:sc.id,keys:k,status,failures,main,second,gross,monthlyPension:annual/12,monthlyGap:gap/12,asset,remaining,saving,net,afterSaving,surplus,retirementYears,immigration:route,routeMet};
  });
  const passed=results.filter(x=>x.status==='pass').length,conditional=results.filter(x=>x.status==='conditional').length,failed=results.filter(x=>x.status==='fail').length,unknown=results.filter(x=>x.status==='unknown').length;
  const all=results.length>0&&passed+conditional===results.length;
  const values=[z,...results],worstSaving=values.some(x=>x.saving===null)?null:Math.max(...values.map(x=>x.saving)),worstCash=values.some(x=>x.afterSaving===null)?null:Math.min(...values.map(x=>x.afterSaving)),worstSurplus=values.some(x=>x.surplus===null)?null:Math.min(...values.map(x=>x.surplus));
  return {results,passed,conditional,failed,unknown,all,worstSaving,worstCash,worstSurplus};
 }
 const actual=measure(r.gross,currentMain,currentSecond,currentMain?a.bonus/currentMain*100:0,a.bonusCount,currentSecond?a.bonus2/currentSecond*100:0,a.bonusCount2,a.workYears,a.workYears2,0,true);
 if(stress.scenarios.length)actual.stress=assess(actual);
 const frontier=[],riskFrontier=[],robustFrontier=[],riskCounts={evaluated:0,all:0,partial:0,none:0,unknown:0},countsByStatus={},best={lowestIncome:null,leastSecond:null,leastAssets:null,leastSaving:null,highestCash:null,highestPension:null,leastMainYears:null,leastSecondYears:null};
 // Minimize gross, secondary income, extra capital, both contribution durations,
 // and required annual saving; maximize annual disposable cash after saving.
 // Pension excess is intentionally not a separate objective after coverage.
 const vector=z=>[z.gross,z.second,z.addedAssets,z.personal.workYears,z.personal.workYears2,z.saving,-z.afterSaving];
 function relation(x,y){let better=false;for(let i=0;i<x.length;i++){if(x[i]>y[i]+eps)return false;if(x[i]<y[i]-eps)better=true}return better?'dominates':'equal'}
 function insert(z,front=frontier,v=vector(z)){
  for(const e of front)if(relation(e.v,v))return;
  for(let i=front.length-1;i>=0;i--)if(relation(v,front[i].v)==='dominates')front.splice(i,1);
  front.push({v,z});
 }
 let bestUnknown=null,bestPensionAny=null,bestImmigrationUnmet=null;
 for(const b of blocks)for(const [r1,n1] of b.mixes1)for(const [r2,n2] of b.mixes2)for(const y1 of b.y1)for(const y2 of b.y2)for(const added of assets){
  const z=measure(b.gross,b.main,b.second,r1,n1,r2,n2,y1,y2,added);
  countsByStatus[z.status]=(countsByStatus[z.status]||0)+1;
  if(!bestPensionAny||z.monthlyPension>bestPensionAny.monthlyPension+eps)bestPensionAny=z;
  if(z.status==='immigration_unmet'&&(!bestImmigrationUnmet||z.immigration.points>bestImmigrationUnmet.immigration.points||z.immigration.points===bestImmigrationUnmet.immigration.points&&z.main>bestImmigrationUnmet.main))bestImmigrationUnmet=z;
  if(z.status==='tax_unknown'&&(!bestUnknown||z.remaining<bestUnknown.remaining-eps))bestUnknown=z;
  if(z.status!=='feasible'&&z.status!=='conditional')continue;
  if(stress.scenarios.length){
   const q=z.stress=assess(z);riskCounts.evaluated++;
   const known=q.passed+q.conditional;
   if(q.all)riskCounts.all++;else if(known)riskCounts.partial++;else riskCounts.none++;
   if(q.unknown)riskCounts.unknown++;
   if(known)insert(z,riskFrontier,[...vector(z),...q.results.map(r=>r.status==='pass'||r.status==='conditional'?0:1),q.unknown]);
   if(q.all)insert(z,robustFrontier,[z.gross,z.second,z.addedAssets,z.personal.workYears,z.personal.workYears2,q.worstSaving,-q.worstCash]);
  }
  insert(z);
 }
 const result=frontier.map(x=>x.z).sort((a,b)=>a.gross-b.gross||a.second-b.second||a.addedAssets-b.addedAssets||a.personal.workYears-b.personal.workYears||a.personal.workYears2-b.personal.workYears2||a.saving-b.saving||b.afterSaving-a.afterSaving);
 const fields={lowestIncome:z=>z.gross,leastSecond:z=>z.second,leastAssets:z=>z.addedAssets,leastSaving:z=>z.saving,highestCash:z=>-z.afterSaving,highestPension:z=>-z.monthlyPension,leastMainYears:z=>z.personal.workYears,leastSecondYears:z=>z.personal.workYears2};
 for(const z of result)for(const [key,fn] of Object.entries(fields))if(!best[key]||fn(z)<fn(best[key])-eps)best[key]=z;
 // Highest pension over admitted candidates, including those dominated on cost/coverage,
 // is intentionally not claimed: best.highestPension is only a frontier representative.
 const risk=riskFrontier.map(x=>x.z).sort((a,b)=>a.gross-b.gross||a.second-b.second||a.addedAssets-b.addedAssets),robust=robustFrontier.map(x=>x.z).sort((a,b)=>a.gross-b.gross||a.second-b.second||a.addedAssets-b.addedAssets);
 return {actual,frontier:result,riskFrontier:risk,robustFrontier:robust,riskCounts,stress,best,bestUnknown,bestPensionAny,bestImmigrationUnmet,immigration:immigration?{route:immigration.route,profile:immigration.profile,policy:immigration.policy,required:immigration.required,h70:immigration.h70,h80:immigration.h80,jskip:immigration.jskip,asOf:immigration.asOf}:null,count,countsByStatus,searchRange:{minGross,maxGross,grossStep,splitStep},target:target/12,incomeFloor:floor,savingYears,expense,extra,assetBudget,limit,conditional:expense===null,objectives:['gross','second','addedAssets','workYears','workYears2','saving','negativeAfterSaving'],sampled:true};
}

return {optimizeSalary,optimizeAllocation,substitutionAnalysis,optimizeJoint,immigrationConstraint,stressScenarios};
});
