/* Pure calculation engine. All monetary inputs and outputs are in 万 JPY. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.JPPR=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const FIELDS={policy:[['rate','报酬比例系数','number',0,1,.000001],['fullYears','基础年金满额年数','number',1,80,1],['refYears','基准参保年数','number',1,80,1],['base','单人满额基础年金 / 年','number',0,1000,.01],['target','历史规划月年金目标','number',0,1000,.0001],['cap','标准报酬月上限','select',[[65,'65（2026）'],[68,'68（2027-09起）'],[71,'71（2028-09起）'],[75,'75（2029-09起）']]],['bonusCap','标准奖金月上限','number',0,10000,.1],['statsYear','家庭统计版本','text']],statistics:[1,2,3,4,5,6].map(n=>['h'+n,n===6?'6人及以上':n+'人家庭平均所得','number',.01,100000,.1]),scenario:[['household','家庭人数（6以上归入同组）','number',1,20,1],['baseCount','参照基础年金人数','number',1,2,1],['singleLine','单人经验收入线','number',0,100000,.1],['policyFactor','政策参照收入倍率（须 >1）','number',1.000001,100,0.01],['assetYears','资产补足年数','number',0,80,1],['buffer','资产安全余量 %','number',0,1000,1],['refBonusPercent','政策参照奖金占比 %','number',0,100,.1],['refBonusCount','参照奖金月份数','number',0,3,1],['applicationDate','预计申请日期 YYYY-MM-DD','text'],['age','预计申请年龄','number',18,100,1],['assets','可用于补足的金融资产 / 万','number',0,100000000,.1]],personal:[['adultCount','实际年金测算人数','number',1,2,1],['salary','主收入：全年工资','number',0,100000,.1],['bonus','主收入：全年奖金','number',0,100000,.1],['bonusCount','主收入：奖金月份数','number',0,3,1],['workYears','主收入：厚生年金年数','number',0,80,1],['baseYears','主收入：基础年金年数','number',0,80,1],['salary2','副收入：全年工资','number',0,100000,.1],['bonus2','副收入：全年奖金','number',0,100000,.1],['bonusCount2','副收入：奖金月份数','number',0,3,1],['workYears2','副收入：厚生年金年数','number',0,80,1],['baseYears2','副收入：基础年金年数','number',0,80,1],['capMode','个人标准报酬上限模式','select',[[0,'固定上限情景'],[1,'按已公布时间表预测']]],['startMonth','主收入参保起始 YYYY-MM','text'],['startMonth2','副收入参保起始 YYYY-MM','text']]};

const VERSION='0.2.0',clone=x=>JSON.parse(JSON.stringify(x));
const groups=Object.keys(FIELDS);
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===s}
function validMonth(s){return /^\d{4}-(0[1-9]|1[0-2])$/.test(s)&&s>='2026-01'}
function defaults(snapshot){return Object.fromEntries(groups.map(g=>[g,clone(snapshot[g])]))}
function validate(d){
 for(const [group,fs] of Object.entries(FIELDS)){
  if(!d[group]||typeof d[group]!=='object')throw Error('缺少参数组 '+group);
  for(const [key,label,type,min,max,step] of fs){const v=d[group][key];
   if(type==='text'){if(typeof v!=='string'||!v.trim()||v.length>100)throw Error(label+' 无效')}
   else if(type==='select'){if(!min.some(x=>x[0]===v))throw Error(label+' 无效')}
   else if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(step===1&&!Number.isInteger(v)))throw Error(label+' 超出范围或格式错误');
  }
 }
 const p=d.policy,s=d.scenario,a=d.personal;
 if(p.rate<=0)throw Error('报酬比例系数必须大于0');
 if(s.baseCount>s.household||a.adultCount>s.household)throw Error('年金人数不能超过家庭人数');
 if(!validDate(s.applicationDate))throw Error('申请日期无效');
 if(!validMonth(a.startMonth)||!validMonth(a.startMonth2))throw Error('参保起始月份必须为 2026-01 或之后的有效月份');
 if(a.bonus>0&&!a.bonusCount||a.bonus2>0&&!a.bonusCount2||s.refBonusPercent>0&&!s.refBonusCount)throw Error('有奖金时需设置奖金月份数');
 if(a.adultCount===1&&(a.salary2||a.bonus2||a.workYears2||a.baseYears2))throw Error('单人实际情景需将副收入及其参保年数设为0');
 return d;
}
function loadParameters(payload,snapshot){
 if(!payload||![1,2].includes(payload.schemaVersion)||!payload.parameters)throw Error('不支持该 JSON 版本');
 const d=defaults(snapshot);
 for(const [g,fs] of Object.entries(FIELDS))for(const [k] of fs){if(Object.hasOwn(payload.parameters[g]||{},k))d[g][k]=payload.parameters[g][k];else if(payload.schemaVersion===2)throw Error('缺少参数 '+g+'.'+k)}
 if(payload.schemaVersion===1){const a=d.personal,s=d.scenario;s.refBonusPercent=a.salary+a.bonus?100*a.bonus/(a.salary+a.bonus):0;s.refBonusCount=a.bonusCount;a.adultCount=s.baseCount;if(a.adultCount===1){a.salary2=a.bonus2=a.workYears2=a.baseYears2=0}}
 return validate(d);
}
const basePart=(B,y,F)=>B*Math.min(y,F)/F;
function standard(s,b,n,p){return Math.min(s,12*p.cap)+(n?Math.min(Math.floor(b/n*10+1e-8)/10,p.bonusCap)*n:0)}
function capAt(month,snapshot){let cap=null;for(const row of snapshot.rules.capSchedule)if(row.from<=month)cap=row.cap;else break;if(cap===null)throw Error('时间表未覆盖该月份');return cap}
function monthAt(start,i){const [y,m]=start.split('-').map(Number),v=y*12+m-1+i;return `${Math.floor(v/12)}-${String(v%12+1).padStart(2,'0')}`}
function accumulated(s,b,n,years,p,mode,start,snapshot){
 if(!mode)return standard(s,b,n,p)*years;
 let total=0;for(let i=0;i<years*12;i++)total+=Math.min(s/12,capAt(monthAt(start,i),snapshot));
 return total+(standard(0,b,n,p)*years);
}

// Main planner transitions are atomic; strict validation remains for external scenarios.
const spouseFields=['salary2','bonus2','bonusCount2','workYears2','baseYears2','startMonth2'];
function transitionHousehold(d,previous,spouseDraft,snapshot,changed){
 const next=clone(d),s=next.scenario,a=next.personal,old=previous.personal,prev=previous.scenario;
 let draft=clone(spouseDraft||Object.fromEntries(spouseFields.map(k=>[k,snapshot.personal[k]])));
 if(changed==='household'&&Number.isInteger(s.household)&&s.household>=1&&s.household<=20){
  const limit=Math.min(2,s.household),oldLimit=Math.min(2,prev.household);
  s.baseCount=prev.baseCount===oldLimit?limit:Math.min(s.baseCount,limit);
  a.adultCount=old.adultCount===oldLimit?limit:Math.min(a.adultCount,limit);
 }
 if(a.adultCount===1&&old.adultCount===2){
  draft=Object.fromEntries(spouseFields.map(k=>[k,old[k]]));
  for(const k of ['salary2','bonus2','workYears2','baseYears2'])a[k]=0;
 }else if(a.adultCount===2&&old.adultCount===1){
  Object.assign(a,draft);
 }
 return {parameters:next,spouseDraft:draft};
}
// Planning convention: single-person income anchor; preserve the historical two-person
// anchor, then scale its earnings component with relative household income.
function automaticTarget(d,snapshot){
 const p=d.policy,s=d.scenario,b=snapshot.policy,base=basePart(p.base,p.refYears,p.fullYears)*s.baseCount;
 const anchor=Math.max(0,(12*b.target-basePart(b.base,b.refYears,b.fullYears)*snapshot.scenario.baseCount)/(b.rate*b.refYears));
 const standard=s.household===1?s.singleLine:anchor*d.statistics['h'+Math.min(6,s.household)]/d.statistics.h2;
 return (base+standard*p.rate*p.refYears)/12;
}

function calc(d,snapshot){
 validate(d);const p=d.policy,s=d.scenario,a=d.personal,h=d.statistics['h'+Math.min(6,s.household)],k=s.singleLine/d.statistics.h1;
 const base=basePart(p.base,p.refYears,p.fullYears)*s.baseCount,ratio=a.salary+a.bonus?a.bonus/(a.salary+a.bonus):0;
 const has2=a.adultCount===2,b2=has2?basePart(p.base,a.baseYears2,p.fullYears):0,actualBase=basePart(p.base,a.baseYears,p.fullYears)+b2;
 const st1=standard(a.salary,a.bonus,a.bonusCount,p),st2=has2?standard(a.salary2,a.bonus2,a.bonusCount2,p):0;
 const acc1=accumulated(a.salary,a.bonus,a.bonusCount,a.workYears,p,a.capMode,a.startMonth,snapshot),acc2=has2?accumulated(a.salary2,a.bonus2,a.bonusCount2,a.workYears2,p,a.capMode,a.startMonth2,snapshot):0;
 const earn2=acc2*p.rate,actual=actualBase+acc1*p.rate+earn2,inc=h*k,req=Math.max(0,(12*p.target-base)/(p.rate*p.refYears));
 const referenceGross=h*s.policyFactor,rr=s.refBonusPercent/100,policyAnnual=base+standard(referenceGross*(1-rr),referenceGross*rr,s.refBonusCount,p)*p.rate*p.refYears;
 const gross=a.salary+a.bonus+(has2?a.salary2+a.bonus2:0),pensionAt=x=>actualBase+earn2+accumulated(x*(1-ratio),x*ratio,a.bonusCount,a.workYears,p,a.capMode,a.startMonth,snapshot)*p.rate;
 let g=null;if(pensionAt(0)>=p.target*12)g=0;else if(pensionAt(1e8)>=p.target*12){let lo=0,hi=1e8;for(let i=0;i<70;i++){let m=(lo+hi)/2;if(pensionAt(m)>=p.target*12)hi=m;else lo=m}g=hi}
 const short=Math.max(0,policyAnnual-actual),historicShort=Math.max(0,p.target*12-actual),assetEstimate=short*s.assetYears*(1+s.buffer/100),historicAsset=historicShort*s.assetYears*(1+s.buffer/100);
 return {h,k,base,inc,req,combined:Math.max(inc,req),policyAnnual,actual,st1,st2,acc1,acc2,g,gross,short,historicShort,referenceGross,assetEstimate,historicAsset,assetGap:Math.max(0,assetEstimate-s.assets),historicAssetGap:Math.max(0,historicAsset-s.assets),incomeEffective:s.applicationDate>=snapshot.rules.incomeEffective,pensionEffective:s.applicationDate>=snapshot.rules.fullGuidelineEffective,statStatus:snapshot.provenance.statistics.status,curve:Array.from({length:8},(_,i)=>{const income=500+100*i;return {income,monthly:(base+income*p.rate*p.refYears)/12}})};
}

// Fixed salary mix capacity, honoring the selected monthly cap schedule and bonus rounding.
// Monetary values are in 万 JPY; earned values below are annual pension entitlements.
function capacity(p,years,start,mode,ratio,count,snapshot){
 const at=g=>accumulated(g*(1-ratio),g*ratio,count,years,p,mode,start,snapshot)*p.rate;
 let wageCap=0;for(let i=0;i<years*12;i++)wageCap=Math.max(wageCap,mode?capAt(monthAt(start,i),snapshot):p.cap);
 const saturation=years?Math.max(ratio<1?12*wageCap/(1-ratio):0,ratio>0&&count?Math.ceil(p.bonusCap*10-1e-8)/10*count/ratio:0):0;
 const max=years?accumulated(ratio<1?12*wageCap:0,ratio>0&&count?Math.ceil(p.bonusCap*10-1e-8)/10*count:0,count,years,p,mode,start,snapshot)*p.rate:0;
 const required=need=>{if(need<=1e-9)return 0;if(need>max+1e-8||!Number.isFinite(saturation))return null;let lo=0,hi=saturation;for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(at(mid)+1e-9>=need)hi=mid;else lo=mid}return hi};
 return {at,max,saturation,required};
}
function reachability(d,snapshot,options={}){
 const r=calc(d,snapshot),p=d.policy,s=d.scenario,a=d.personal,has2=a.adultCount===2,base=r.actual-(r.acc1+r.acc2)*p.rate;
 const mainRatio=a.salary+a.bonus?a.bonus/(a.salary+a.bonus):0;
 const spouseGross=a.salary2+a.bonus2;
 const years=options.years??(a.workYears2||p.refYears);
 const ratio=options.bonusPercent===undefined?(spouseGross?a.bonus2/spouseGross:s.refBonusPercent/100):options.bonusPercent/100;
 const count=options.bonusCount??(spouseGross?a.bonusCount2:s.refBonusCount);
 if(!Number.isInteger(years)||years<0||years>80||!Number.isFinite(ratio)||ratio<0||ratio>1||!Number.isInteger(count)||count<0||count>3||ratio>0&&!count)throw Error('第二收入者假设无效：年数 0–80、奖金占比 0–100%、奖金月份 0–3，有奖金时月份须大于0');
 const main=capacity(p,a.workYears,a.startMonth,a.capMode,mainRatio,a.bonusCount,snapshot),second=has2?capacity(p,years,a.startMonth2,a.capMode,ratio,count,snapshot):null;
 const factor=s.assetYears*(1+s.buffer/100),assets=gap=>Math.max(0,gap)*factor,remaining=gap=>Math.max(0,assets(gap)-s.assets);
 const targets=[['historical',p.target*12],['policy',r.policyAnnual]];
 function evaluate(name,target){
  const aloneMax=base+main.max,withCurrent=aloneMax+r.acc2*p.rate,dualMax=aloneMax+(second?.max??0);
  const gap=Math.max(0,target-aloneMax),afterCurrent=Math.max(0,target-withCurrent),afterDual=Math.max(0,target-dualMax);
  const currentNeed=Math.max(0,target-base-r.acc1*p.rate);
  const rows=[0,a.salary+a.bonus,...[.25,.5,.75,1].map(x=>main.saturation*x)].filter(Number.isFinite).sort((x,y)=>x-y).filter((x,i,all)=>!i||x-all[i-1]>1e-6).map(gross=>{
   const earned=main.at(gross),need=Math.max(0,target-base-earned),secondRequired=second?second.required(need):need<=1e-9?0:null;
   const actualSecond=secondRequired===null?(second?.max??0):second?second.at(secondRequired):0;
   return {gross,mainMonthly:(base+earned)/12,secondRequired,secondStandard:second&&years?need/(p.rate*years):null,assetSingle:assets(need),assetWithSecond:assets(need-actualSecond),remainingSingle:remaining(need),remainingWithSecond:remaining(need-actualSecond),incomeGap:secondRequired===null?null:Math.max(0,r.inc-gross-secondRequired)};
  });
  return {name,target,aloneMax,withCurrent,dualMax,gap,afterCurrent,afterDual,currentGap:Math.max(0,target-r.actual),assetAtActual:assets(target-r.actual),assetAtMainMax:assets(gap),assetAtCurrentSpouseMax:assets(afterCurrent),assetAtDualMax:assets(afterDual),remainingAtActual:remaining(target-r.actual),remainingAtMainMax:remaining(gap),remainingAtCurrentSpouseMax:remaining(afterCurrent),remainingAtDualMax:remaining(afterDual),secondGrossAtMainMax:second?second.required(gap):gap<=1e-9?0:null,secondGrossAtMainActual:second?second.required(currentNeed):currentNeed<=1e-9?0:null,secondStandardAtMainMax:second&&years?gap/(p.rate*years):null,rows};
 }
 return {mainSaturation:main.saturation,mainMaxEarned:main.max,mainYears:a.workYears,mainRatio,secondEnabled:has2,secondYears:years,secondRatio:ratio,secondCount:count,secondSaturation:second?.saturation??null,secondMaxEarned:second?.max??0,base,actual:r.actual,householdIncomeTarget:r.inc,currentIncome:r.gross,results:Object.fromEntries(targets.map(([name,target])=>[name,evaluate(name,target)]))};
}


// Comparable curves: same actual base pension, years, spouse contribution and salary mix.
// Only the main earner's remuneration cap and bonus rounding differ.
function planningCoverage(d,snapshot){
 const r=calc(d,snapshot),p=d.policy,a=d.personal,other=a.adultCount===2?a.salary2+a.bonus2:0;
 const ratio=a.salary+a.bonus?a.bonus/(a.salary+a.bonus):0;
 const fixed=r.actual-r.acc1*p.rate;
 const cap=capacity(p,a.workYears,a.startMonth,a.capMode,ratio,a.bonusCount,snapshot);
 const pensionMain=cap.required(p.target*12-fixed);
 const incomeMain=Math.max(0,r.inc-other);
 const requiredMain=pensionMain===null?null:Math.max(incomeMain,pensionMain);
 const requiredHousehold=requiredMain===null?null:requiredMain+other;
 const ceiling=Number.isFinite(cap.saturation)?cap.saturation:0;
 const extent=Math.max(1200,a.salary+a.bonus,requiredMain??0,ceiling);
 const end=Math.ceil(extent/100)*100;
 const points=[...Array.from({length:25},(_,i)=>end*i/24),a.salary+a.bonus,requiredMain,ceiling].filter(x=>x!==null&&Number.isFinite(x)&&x>=0).sort((x,y)=>x-y).filter((x,i,all)=>!i||x-all[i-1]>1e-6);
 const curve=points.map(gross=>({gross,uncapped:(fixed+gross*p.rate*a.workYears)/12,capped:(fixed+cap.at(gross))/12}));
 return {incomeMain,pensionMain,requiredMain,requiredHousehold,other,actualMain:a.salary+a.bonus,actualHousehold:r.gross,actualMonthly:r.actual/12,target:p.target,maxMonthly:(fixed+cap.max)/12,saturation:ceiling,curve};
}


// Static pension + accumulated savings route. No return, inflation or future tax forecast.
function savingsCoverage(d,snapshot,options,netAt){
 const r=calc(d,snapshot),p=d.policy,s=d.scenario,a=d.personal,other=a.adultCount===2?a.salary2+a.bonus2:0;
 const o=options||{},years=o.years??30,expense=o.monthlyExpense??null,maxGross=o.maxGross??5000,mode=o.target??'historical';
 if(!Number.isInteger(years)||years<0||years>80||expense!==null&&(!Number.isFinite(expense)||expense<0||expense>10000)||!Number.isFinite(maxGross)||maxGross<0||maxGross>10000||!['historical','policy'].includes(mode)||typeof netAt!=='function')throw Error('储蓄方案参数无效');
 const ratio=a.salary+a.bonus?a.bonus/(a.salary+a.bonus):0, fixed=r.actual-r.acc1*p.rate;
 const cap=capacity(p,a.workYears,a.startMonth,a.capMode,ratio,a.bonusCount,snapshot);
 const target=mode==='historical'?p.target*12:r.policyAnnual;
 const incomeFloor=mode==='historical'?r.inc:r.referenceGross,lower=Math.max(0,incomeFloor-other);
 const pensionOnly=cap.required(target-fixed),pureMain=pensionOnly===null?null:Math.max(lower,pensionOnly);
 const factor=s.assetYears*(1+s.buffer/100);
 function evaluate(main){
  const annual=fixed+cap.at(main),gap=Math.max(0,target-annual),asset=gap*factor,remaining=Math.max(0,asset-s.assets);
  const requiredSaving=years?remaining/years:remaining<=1e-8?0:null;
  const rawAsset=gap*s.assetYears,rawRemaining=Math.max(0,rawAsset-s.assets),rawSaving=years?rawRemaining/years:rawRemaining<=1e-8?0:null;
  const candidateNet=netAt(main,other),net=typeof candidateNet==='number'&&Number.isFinite(candidateNet)&&candidateNet>=0?candidateNet:null;
  const surplus=net===null||expense===null?null:net-expense*12;
  const accumulated=surplus===null?null:Math.max(0,surplus)*years;
  const assetShort=accumulated===null?null:Math.max(0,remaining-accumulated);
  const incomeMet=main+other+1e-8>=incomeFloor;
  const feasible=surplus===null||requiredSaving===null?false:incomeMet&&surplus>=-1e-8&&surplus+1e-8>=requiredSaving;
  return {main,household:main+other,monthlyPension:annual/12,monthlyGap:gap/12,asset,remaining,requiredSaving,rawAsset,rawRemaining,rawSaving,net,surplus,accumulated,assetShort,incomeMet,feasible};
 }
 let solution=null,checked=0,supported=0;
 if(expense!==null&&lower<=maxGross){
  // Search exact income floor, then whole 万 increments; taxes may be nonmonotone.
  function tryGross(g){const v=evaluate(g);checked++;if(v.net!==null)supported++;if(v.feasible)solution=v}
  tryGross(lower);
  for(let g=Math.ceil(lower+1e-8);!solution&&g<=maxGross;g++)tryGross(g);
 }
 const actual=evaluate(a.salary+a.bonus),historicalReference=evaluate(Math.max(0,r.combined-other)),pure=pureMain===null?null:evaluate(pureMain),points=[lower,a.salary+a.bonus,historicalReference.main,Math.max(0,r.req-other),900,1000,1100,1200,pureMain,solution?.main??null].filter(x=>x!==null&&Number.isFinite(x)&&x>=0).sort((a,b)=>a-b).filter((x,i,all)=>!i||x-all[i-1]>1e-6);
 return {target:target/12,incomeFloor,lower,pureMain,pureHousehold:pureMain===null?null:pureMain+other,other,years,expense,maxGross,actual,comparison:{actual,historicalReference,pure},historicalReferenceHousehold:r.combined,solution,checked,supported,status:expense===null?'expense_required':solution?'feasible':!supported?'tax_unavailable_or_outside_search':'no_feasible_in_search',rows:points.map(evaluate)};
}

function exportScenario(d,snapshot){return {schemaVersion:2,modelVersion:VERSION,policySnapshot:snapshot.snapshotId,exportedAt:new Date().toISOString(),parameters:validate(clone(d))}}
function verifySnapshot(s){
 if(s.schemaVersion!==2||s.unit!=='JPY_10000'||typeof s.snapshotId!=='string'||!validDate(s.asOf))throw Error('Invalid snapshot metadata');validate(defaults(s));
 const r=s.rules;if(!validDate(r.incomeEffective)||!validDate(r.fullGuidelineEffective)||r.incomeEffective>r.fullGuidelineEffective)throw Error('Invalid policy dates');
 if(!Array.isArray(r.capSchedule)||!r.capSchedule.length||r.capSchedule[0].from!=='2026-01')throw Error('Invalid cap schedule');
 for(let i=0;i<r.capSchedule.length;i++){const x=r.capSchedule[i];if(!validMonth(x.from)||!Number.isFinite(x.cap)||x.cap<=0||(i&&x.from<=r.capSchedule[i-1].from))throw Error('Invalid cap schedule entry')}
 if(!s.provenance?.statistics?.status)throw Error('Missing statistics provenance');return s;
}
return {VERSION,FIELDS,defaults,validate,loadParameters,transitionHousehold,automaticTarget,calc,reachability,planningCoverage,savingsCoverage,standard,capAt,accumulated,exportScenario,verifySnapshot};
});
