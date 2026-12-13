/* v0.6: technical HSP / gross-net / joint planning; no DOM or I/O. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine'),require('./pension'));else root.JPPRDecision=factory(root.JPPR,root.JPPRPension)})(typeof globalThis!=='undefined'?globalThis:this,function(E,P){
'use strict';
const check=(v,m)=>{if(!v)throw Error(m)},n=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,clone=x=>JSON.parse(JSON.stringify(x));
const band=a=>a<30?0:a<35?1:a<40?2:3;
const step=(rows,v)=>rows.reduce((p,[min,points])=>v>=min?points:p,0);
function defaults(s){return {profile:{age:32,education:'master',experience:3.5,qualifications:2,japanese:'none',research:false,otherPoints:0},policy:{mode:'current',salaryShift:0},income:{salary:780,bonus:120,bonusCount:2,spouseSalary:0,spouseBonus:0,spouseBonusCount:0,spouseAge:30,dependentSpouse:true,monthlyNetTarget:0},pension:{household:2,workYears:30,baseYears:30,spouseWorkYears:0,spouseBaseYears:30,assetYears:30,assets:0,applicationDate:s.scenario.applicationDate,model:'legacy',mainStart:'2028-01',spouseStart:'2028-01'}}}
function validate(d,t){
 const p=d.profile,o=d.policy,i=d.income,r=d.pension;
 check(p&&Number.isInteger(p.age)&&n(p.age,18,64)&&Object.hasOwn(t.hsp.education,p.education)&&n(p.experience,0,60)&&Number.isInteger(p.qualifications)&&n(p.qualifications,0,20)&&Object.hasOwn(t.hsp.japanese,p.japanese)&&typeof p.research==='boolean'&&Number.isInteger(p.otherPoints)&&n(p.otherPoints,0,100),'Invalid HSP profile');
 check(o&&['current','reported_floor','hypothetical_shift'].includes(o.mode)&&n(o.salaryShift,0,500)&&Number.isInteger(o.salaryShift),'Invalid policy scenario');
 check(i&&['salary','bonus','spouseSalary','spouseBonus'].every(k=>n(i[k],0,5000))&&['bonusCount','spouseBonusCount'].every(k=>Number.isInteger(i[k])&&n(i[k],0,3))&&(!i.bonus||i.bonusCount)&&(!i.spouseBonus||i.spouseBonusCount)&&Number.isInteger(i.spouseAge)&&n(i.spouseAge,18,64)&&typeof i.dependentSpouse==='boolean'&&n(i.monthlyNetTarget,0,200),'Invalid salary scenario');
 check(!i.dependentSpouse||i.spouseSalary+i.spouseBonus===0,'Dependent spouse must have zero employment income in this model');
 check(r&&[1,2].includes(r.household)&&['workYears','baseYears','spouseWorkYears','spouseBaseYears'].every(k=>Number.isInteger(r[k])&&n(r[k],0,40))&&Number.isInteger(r.assetYears)&&n(r.assetYears,0,80)&&n(r.assets,0,1e8),'Invalid pension scenario');
 check(r.household===2||(!i.spouseSalary&&!i.spouseBonus&&!r.spouseWorkYears&&!r.spouseBaseYears&&!i.dependentSpouse),'Single household cannot include spouse');
 return d;
}
function score(p,gross,o,t){
 const h=t.hsp,b=band(p.age),shift=o.mode==='hypothetical_shift'?o.salaryShift:0,floor=o.mode==='current'?h.currentFloor:o.mode==='reported_floor'?h.reportedFloor:h.currentFloor+shift;
 const salaryPoints=h.salaryRows.reduce((v,row)=>gross>=row[0]+shift?row[b+1]:v,0);
 const breakdown={education:h.education[p.education],experience:step(h.experience,p.experience),age:h.agePoints[b],qualifications:Math.min(p.qualifications*h.qualPoints,h.qualMax),japanese:h.japanese[p.japanese],research:p.research?h.research:0,other:p.otherPoints,salary:salaryPoints};
 const points=Object.values(breakdown).reduce((a,b)=>a+b,0);
 return {points,breakdown,floor,meetsFloor:gross>=floor,hsp70:gross>=floor&&points>=70,hsp80:gross>=floor&&points>=80,scenario:o.mode,shift};
}
function required(p,o,t,target){
 const h=t.hsp,shift=o.mode==='hypothetical_shift'?o.salaryShift:0,floor=score(p,0,o,t).floor;
 const choices=[...new Set([floor,...h.salaryRows.map(r=>Math.max(floor,r[0]+shift))])].sort((a,b)=>a-b);
 return choices.find(g=>score(p,g,o,t).points>=target)??null;
}
const grade=(monthly,t)=>step(t.grades,monthly);
const roundTax=x=>Math.floor(Math.max(0,x)*10+1e-8)/10;
function spouseDeduction(income){return income<=900?[38,33]:income<=950?[26,22]:income<=1000?[13,11]:[0,0]}
function employee(salary,bonus,count,age,dependent,t){
 const gross=salary+bonus;
 if(gross===0)return {gross:0,net:0,status:'zero_income_assumed_no_separate_premiums'};
 if(gross<t.grossMin||gross>t.grossMax||salary<=0)return {gross,net:null,status:'outside_supported_tax_range'};
 const monthly=grade(salary/12,t),penMonthly=Math.max(t.pensionMin,Math.min(t.pensionMax,monthly));
 const each=count?Math.floor(bonus/count*10+1e-8)/10:0;
 const hb=Math.min(t.healthBonusCap,each*count),pb=Math.min(t.pensionBonusCap,each)*count;
 const health=(12*monthly+hb)*t.healthRate/2,care=age>=40?(12*monthly+hb)*t.careRate/2:0,child=(12*monthly+hb)*t.childRate/2,pension=(12*penMonthly+pb)*t.pensionRate/2,employment=gross*t.employmentRate;
 const social=health+care+child+pension+employment;
 const salaryDeduction=gross<=850?gross*.1+110:195,income=gross-salaryDeduction;
 const basic=t.basic.find(r=>income<=r[0])?.[1]??0,sp=dependent?spouseDeduction(income):[0,0];
 const taxable=roundTax(income-social-basic-sp[0]),br=t.incomeBrackets.find(r=>r[0]===null||taxable<=r[0]);
 const national=Math.max(0,taxable*br[1]-br[2])*(1+t.reconstruction);
 const rb=income<=2400?43:income<=2450?29:income<=2500?15:0,rt=roundTax(income-social-rb-sp[1]);
 const diff=5+(dependent?(income<=900?5:income<=950?4:income<=1000?2:0):0);
 const adjustment=income>2500?0:rt<=200?Math.min(diff,rt)*.05:Math.max(5,diff-(rt-200))*.05;
 const resident=Math.max(0,rt*t.residentRate-adjustment)+t.residentFixed;
 return {status:'annualized_estimate',gross,net:gross-social-national-resident,monthlyStandardHealth:monthly,monthlyStandardPension:penMonthly,health,care,child,pension,employment,social,salaryDeduction,income,basic,spouseDeduction:sp[0],residentSpouseDeduction:sp[1],national,resident,adjustment};
}
function split(g,ratio){return [g*(1-ratio),g*ratio]}
function joint(d,s,t,gradeTable){
 validate(d,t);E.verifySnapshot(s);const p=d.profile,o=d.policy,i=d.income,r=d.pension;
 const gross=i.salary+i.bonus,other=i.spouseSalary+i.spouseBonus,ratio=gross?i.bonus/gross:0;
 const a=E.defaults(s);Object.assign(a.scenario,{household:r.household,baseCount:r.household,assets:r.assets,assetYears:r.assetYears,applicationDate:r.applicationDate,age:p.age});
 Object.assign(a.personal,{adultCount:r.household,salary:i.salary,bonus:i.bonus,bonusCount:i.bonusCount,workYears:r.workYears,baseYears:r.baseYears,salary2:i.spouseSalary,bonus2:i.spouseBonus,bonusCount2:i.spouseBonusCount,workYears2:r.spouseWorkYears,baseYears2:r.spouseBaseYears});
 const pr=E.calc(a,s),mode=r.model||'legacy';check(['legacy','fixed2026','schedule'].includes(mode),'Invalid pension model'); const graded=mode==='legacy'?null:P.family(d,s,gradeTable||((typeof module==='object'&&module.exports)?require('../data/pension/2026-12-13.json'):globalThis.JPPR_GRADES),mode); const h=score(p,gross,o,t),h70=required(p,o,t,70),h80=required(p,o,t,80);
 const skEducation=['master','doctor'].includes(p.education)||p.experience>=t.hsp.jskipYears,sk=skEducation?t.hsp.jskipSalary:null;
 const taxAt=g=>{const [salary,bonus]=split(g,ratio),main=employee(salary,bonus,i.bonusCount,p.age,i.dependentSpouse,t.tax),spouse=employee(i.spouseSalary,i.spouseBonus,i.spouseBonusCount,i.spouseAge,false,t.tax);return {main,spouse,net:main.net===null||spouse.net===null||r.household===2&&other===0&&!i.dependentSpouse?null:main.net+spouse.net}};
 const tax=taxAt(gross);
 // Search whole 万 increments, not monotonic bisection: deductions and grade thresholds can cause jumps.
 let netRequired=i.monthlyNetTarget===0?0:null;
 if(netRequired===null)for(let g=t.tax.grossMin;g<=t.tax.grossMax;g++){const x=taxAt(g).net;if(x!==null&&x>=12*i.monthlyNetTarget){netRequired=g;break}}
 const householdMain=Math.max(0,pr.inc-other),pensionRequired=graded?graded.requiredMainGross:pr.g,economic=pensionRequired===null?null:Math.max(householdMain,pensionRequired);
 const total=route=>{
  if(route===null||economic===null||netRequired===null)return null;
  const lower=Math.max(route,economic,netRequired);
  if(i.monthlyNetTarget===0)return lower;
  for(let g=Math.ceil(lower-1e-9);g<=t.tax.grossMax;g++){const x=taxAt(g).net;if(x!==null&&x>=12*i.monthlyNetTarget)return g}
  return null;
 };
 return {asOf:t.asOf,snapshot:s.snapshotId,hsp:h,required:{hsp70:h70,hsp80:h80,jskip:sk},jskip:{educationOrExperience:skEducation,meets:sk!==null&&gross>=sk},tax,pr:{householdGross:pr.gross,historicalHouseholdIncome:pr.inc,historicalStandardRemuneration:pr.req,historicalMainGross:pr.g,selectedMainGross:pensionRequired,model:mode,graded,monthlyPension:graded?graded.monthly:pr.actual/12,referenceMonthlyPension:graded?graded.referenceAnnual/12:pr.policyAnnual/12,assetGap:graded?graded.assetGap:pr.assetGap,statStatus:pr.statStatus},planning:{householdMain,economic,netRequired,combined70:total(h70),combined80:total(h80),combinedJskip:total(sk)},notes:['HSP technical 1(b) only; user certifies eligible qualifications and additional points.','Reported 400 floor and shifted salary table are scenario assumptions; J-Skip unchanged in scenarios.','PR historical planning targets are not legal approval thresholds. No automatic PR approval or date.','Tax is annualized end-2026 Tokyo employee estimate, not actual tax year payroll; resident tax assumes same income previous year. Zero-income dependent spouse assumes no separate insurance; zero-income nondependent spouse makes family net unsupported; no low-income tax module.','Joint target uses selected pension model; legacy results retained separately. Tax uses fixed 2026 grades; no future tax forecast.']};
}
return {defaults,validate,score,required,grade,employee,joint};
});
