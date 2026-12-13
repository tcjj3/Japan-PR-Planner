/* Grade-based projection, separate from historical engine. Money at boundaries in JPY. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.JPPRPension=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const check=(v,m)=>{if(!v)throw Error(m)},integer=x=>Number.isSafeInteger(x)&&x>=0,month=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s)&&s>='2026-01'&&s<='2200-12';
function validate(t){
 check(t&&t.schemaVersion===1&&t.unit==='JPY'&&Array.isArray(t.grades)&&t.grades.length===32&&Array.isArray(t.extensions)&&integer(t.bonusMonthlyCap)&&t.bonusMonthlyCap>0&&typeof t.rate==='number'&&Number.isFinite(t.rate)&&t.rate>0,'Invalid pension table');
 let lo=-1,st=0;for(const row of t.grades){check(Array.isArray(row)&&row.length===2&&row.every(integer)&&row[0]>lo&&row[1]>st,'Invalid grade row');[lo,st]=row}
 check(t.grades[0][0]===0,'Invalid first grade');
 let last='2026-01';for(const r of t.extensions){check(month(r.from)&&r.from>last&&integer(r.lower)&&integer(r.standard)&&r.lower>lo&&r.standard>st,'Invalid grade extension');last=r.from;lo=r.lower;st=r.standard}
 return t;
}
function grade(yen,at,t,mode='schedule'){
 check(integer(yen)&&month(at)&&['fixed2026','schedule'].includes(mode),'Invalid grade input');
 let result=t.grades[0][1];for(const [lo,st] of t.grades){if(yen<lo)break;result=st}
 if(mode==='schedule')for(const x of t.extensions)if(at>=x.from&&yen>=x.lower)result=x.standard;
 return result;
}
function addMonth(start,i){const [y,m]=start.split('-').map(Number),v=y*12+m-1+i;return Math.floor(v/12)+'-'+String(v%12+1).padStart(2,'0')}
function bonus(payments,t){check(Array.isArray(payments)&&payments.every(integer),'Invalid bonus payments');const sum=payments.reduce((a,b)=>a+b,0);check(integer(sum),'Bonus overflow');return Math.min(t.bonusMonthlyCap,Math.floor(sum/1000)*1000)}
function project(p,t,mode='schedule'){
 validate(t);check(p&&integer(p.monthlyYen)&&month(p.start)&&integer(p.months)&&p.months<=480&&['fixed2026','schedule'].includes(mode)&&Array.isArray(p.bonuses)&&p.bonuses.length===12&&p.bonuses.every(x=>Array.isArray(x)&&x.every(integer))&&p.bonuses.filter(x=>x.some(y=>y>0)).length<=3,'Invalid projection');
 check(!p.months||p.monthlyYen>0||p.bonuses.every(x=>x.every(y=>y===0)),'Bonus-only employment unsupported');
 const rows=[];let salary=0,bonuses=0;
 for(let i=0;i<p.months;i++){
  const at=addMonth(p.start,i);check(month(at),'Projection out of date range');
  const employed=p.monthlyYen>0,standard=employed?grade(p.monthlyYen,at,t,mode):0,award=employed?bonus(p.bonuses[Number(at.slice(5))-1],t):0;
  salary+=standard;bonuses+=award;rows.push({month:at,standardSalaryYen:standard,standardBonusYen:award});
 }
 return {mode,months:p.months,standardSalaryYen:salary,standardBonusYen:bonuses,standardTotalYen:salary+bonuses,annualEarningsPensionYen:(salary+bonuses)*t.rate,rows};
}
function equalPlan(salary,award,count,years,start){
 check([salary,award].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100000)&&integer(count)&&count<=3&&(!award||count>0)&&integer(years)&&years<=40,'Invalid annual plan');
 const b=Array.from({length:12},()=>[]),total=Math.round(award*10000);
 for(let i=0;i<count;i++){const index=Math.floor((i+1)*12/count)-1;b[index].push(Math.floor(total/count)+(i<total%count?1:0))}
 return {monthlyYen:Math.round(salary*10000/12),start,months:years*12,bonuses:b};
}
function family(d,s,t,mode){
 const i=d.income,r=d.pension,p=s.policy,mainStart=r.mainStart||'2028-01',spouseStart=r.spouseStart||mainStart;
 const mainPlan=equalPlan(i.salary,i.bonus,i.bonusCount,r.workYears,mainStart),spousePlan=equalPlan(i.spouseSalary,i.spouseBonus,i.spouseBonusCount,r.spouseWorkYears,spouseStart);
 const main=project(mainPlan,t,mode),spouse=project(spousePlan,t,mode),base=p.base*(Math.min(r.baseYears,p.fullYears)+(r.household===2?Math.min(r.spouseBaseYears,p.fullYears):0))/p.fullYears;
 const rate=p.rate,earn=x=>x.standardTotalYen*rate/10000,other=earn(spouse),annual=base+earn(main)+other;
 const gross=i.salary+i.bonus,ratio=gross?i.bonus/gross:0;
 const pensionAt=g=>base+other+earn(project(equalPlan(g*(1-ratio),g*ratio,i.bonusCount,r.workYears,mainStart),t,mode));
 const target=12*p.target;let required=null;
 // Integer 万 JPY, monotonic under fixed split; cap saturation means null, not infinity.
 if(pensionAt(0)>=target)required=0;else if(pensionAt(100000)>=target){let lo=0,hi=100000;while(hi-lo>1){const m=Math.floor((lo+hi)/2);if(pensionAt(m)>=target)hi=m;else lo=m}required=hi}
 const h=s.statistics['h'+r.household],referenceGross=h*s.scenario.policyFactor,rr=s.scenario.refBonusPercent/100;
 const refPlan=equalPlan(referenceGross*(1-rr),referenceGross*rr,s.scenario.refBonusCount,p.refYears,mainStart);
 const referenceAnnual=p.base*Math.min(p.refYears,p.fullYears)*r.household/p.fullYears+earn(project(refPlan,t,mode));
 return {mode,annual,monthly:annual/12,referenceAnnual,requiredMainGross:required,assetGap:Math.max(0,Math.max(0,referenceAnnual-annual)*r.assetYears*(1+s.scenario.buffer/100)-r.assets),standardMain:main.standardTotalYen/10000,standardSpouse:spouse.standardTotalYen/10000,mainStart,spouseStart,limitations:['Constant nominal pay; grade assignment approximated from monthly remuneration, not actual employer filings.','Future cap additions known through 2029; other grades and future amounts held constant.','No revaluation, exemptions, actual qualification history or age-based asset rule.']};
}
return {validate,grade,bonus,project,equalPlan,family};
});
