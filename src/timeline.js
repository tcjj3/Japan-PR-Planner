/* Monthly career/residence scenarios. No I/O, no legal approval prediction. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./decision'),require('./pension'));else root.JPPRTimeline=factory(root.JPPRDecision,root.JPPRPension)})(typeof globalThis!=='undefined'?globalThis:this,function(D,P){
'use strict';
const check=(x,m)=>{if(!x)throw Error(m)},cp=x=>JSON.parse(JSON.stringify(x)),num=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const month=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s)&&s>='1900-01'&&s<='2200-12';
function idx(s){check(month(s),'Invalid month: '+s);const [y,m]=s.split('-').map(Number);return y*12+m-1}
function at(n){return Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0')}
function age(b,m){return Math.floor((idx(m)-idx(b))/12)}
function defaults(){return {schemaVersion:1,anchor:'2026-12',birthMonth:'1994-06',spouseBirthMonth:'1996-06',entryFrom:'2027-01',entryTo:'2030-01',entryStep:12,end:'2035-01',experience:3.5,experienceBefore:0,experienceAfter:1,education:'master',qualifications:2,japanese:'none',research:false,otherPoints:0,entryGross:900,growthPercent:3,bonusPercent:13.3333333333333,bonusCount:2,household:2,spouseGross:0,spouseBonusPercent:0,spouseBonusCount:0,dependentSpouse:true,initialBaseMonths:0,initialSpouseBaseMonths:0,initialStandardYen:0,initialSpouseStandardYen:0,baseCoverage:true,spouseBaseCoverage:true,assets:0,assetYears:30,monthlyNetTarget:0,policy:{mode:'current',salaryShift:0},events:[],policyEvents:[]}}
const profileKeys=['education','qualifications','japanese','research','otherPoints'];
function validate(d,t){
 check(d&&d.schemaVersion===1,'Invalid scenario version');
 for(const k of ['anchor','birthMonth','spouseBirthMonth','entryFrom','entryTo','end'])check(month(d[k]),'Invalid '+k);
 check(d.anchor>=t.asOf.slice(0,7)&&d.anchor<=d.entryFrom&&d.entryFrom<=d.entryTo&&d.entryTo<=d.end&&idx(d.end)-idx(d.anchor)<=240,'Invalid timeline range (max 20 years)');
 check(age(d.birthMonth,d.anchor)>=18&&age(d.birthMonth,d.end)<=64&&age(d.spouseBirthMonth,d.anchor)>=18&&age(d.spouseBirthMonth,d.end)<=64,'Supported ages 18–64');
 check([1,3,6,12].includes(d.entryStep)&&Math.floor((idx(d.entryTo)-idx(d.entryFrom))/d.entryStep)<=120,'Invalid entry search interval');
 check(num(d.experience,0,40)&&num(d.experienceBefore,0,1)&&num(d.experienceAfter,0,1)&&num(d.entryGross,1,5000)&&num(d.growthPercent,-20,30)&&num(d.bonusPercent,0,99)&&num(d.spouseGross,0,5000)&&num(d.spouseBonusPercent,0,99)&&[0,1,2,3].includes(d.bonusCount)&&[0,1,2,3].includes(d.spouseBonusCount)&&(!d.bonusPercent||d.bonusCount)&&(!d.spouseBonusPercent||d.spouseBonusCount),'Invalid earnings/experience');
 check([1,2].includes(d.household)&&typeof d.dependentSpouse==='boolean'&&(!d.dependentSpouse||d.spouseGross===0)&&typeof d.baseCoverage==='boolean'&&typeof d.spouseBaseCoverage==='boolean','Invalid household');
 for(const k of ['initialBaseMonths','initialSpouseBaseMonths'])check(Number.isInteger(d[k])&&num(d[k],0,480),'Invalid base coverage');
 for(const k of ['initialStandardYen','initialSpouseStandardYen'])check(Number.isSafeInteger(d[k])&&num(d[k],0,1e12),'Invalid historical remuneration');
 check(d.household===2||(!d.spouseGross&&!d.dependentSpouse&&!d.initialSpouseBaseMonths&&!d.initialSpouseStandardYen&&!d.spouseBaseCoverage),'Single household contains spouse');
 check(num(d.assets,0,1e8)&&num(d.assetYears,0,80)&&num(d.monthlyNetTarget,0,200),'Invalid economic targets');
 const validProfile=p=>Object.hasOwn(t.hsp.education,p.education)&&Number.isInteger(p.qualifications)&&num(p.qualifications,0,20)&&Object.hasOwn(t.hsp.japanese,p.japanese)&&typeof p.research==='boolean'&&Number.isInteger(p.otherPoints)&&num(p.otherPoints,0,100);
 const validPolicy=p=>p&&['current','reported_floor','hypothetical_shift'].includes(p.mode)&&Number.isInteger(p.salaryShift)&&num(p.salaryShift,0,500);
 check(validProfile(d)&&validPolicy(d.policy),'Invalid profile or policy');
 check(Array.isArray(d.events)&&Array.isArray(d.policyEvents)&&d.events.length<=60&&d.policyEvents.length<=60,'Invalid milestones');
 let last='';let profile=Object.fromEntries(profileKeys.map(k=>[k,d[k]]));
 for(const e of d.events){check(e&&month(e.from)&&e.from>=d.anchor&&e.from<=d.end&&e.from>last&&e.set&&Object.keys(e.set).length>0&&Object.keys(e.set).every(k=>profileKeys.includes(k)||k==='grossOverride'),'Invalid milestone');Object.assign(profile,e.set);check(validProfile(profile)&&(!Object.hasOwn(e.set,'grossOverride')||e.set.grossOverride===null||num(e.set.grossOverride,1,5000)),'Invalid milestone value');last=e.from}
 last='';for(const e of d.policyEvents){check(e&&month(e.from)&&e.from>=d.anchor&&e.from<=d.end&&e.from>last&&validPolicy(e.policy),'Invalid policy milestone');last=e.from}
 return d;
}
function context(d,m,entry,t){
 const elapsed=idx(m)-idx(d.anchor),pre=Math.min(elapsed,idx(entry)-idx(d.anchor)),post=Math.max(0,idx(m)-idx(entry));
 const p={age:age(d.birthMonth,m),experience:Math.min(60,d.experience+(pre*d.experienceBefore+post*d.experienceAfter)/12),...Object.fromEntries(profileKeys.map(k=>[k,d[k]]))};
 let override=null;for(const e of d.events){if(e.from>m)break;for(const [k,v] of Object.entries(e.set)){if(k==='grossOverride')override=v;else p[k]=v}}
 let policy=d.policy;for(const e of d.policyEvents){if(e.from>m)break;policy=e.policy}
 const gross=override??d.entryGross*Math.pow(1+d.growthPercent/100,Math.floor(post/12));
 return {profile:p,policy,gross,score:D.score(p,gross,policy,t)};
}
function split(g,p){const b=g*p/100;return [g-b,b]}
function creditedMonth(g,percent,count,m,table){
 if(g===0)return 0;
 const [salary,bonus]=split(g,percent);
 const monthly=Math.round(salary*10000/12),annualBonus=Math.round(bonus*10000);
 check(Number.isSafeInteger(monthly)&&Number.isSafeInteger(annualBonus),'Salary projection overflow');
 const monthNo=Number(m.slice(5));let payments=[];
 for(let j=0;j<count;j++)if(Math.floor((j+1)*12/count)===monthNo)payments.push(Math.floor(annualBonus/count)+(j<annualBonus%count?1:0));
 return P.grade(monthly,m,table,'schedule')+P.bonus(payments,table);
}
function economic(d,c,m,s,t){
 const [salary,bonus]=split(c.gross,d.bonusPercent),[ss,sb]=split(d.spouseGross,d.spouseBonusPercent);
 const main=D.employee(salary,bonus,d.bonusCount,c.profile.age,d.dependentSpouse,t.tax),spouse=D.employee(ss,sb,d.spouseBonusCount,age(d.spouseBirthMonth,m),false,t.tax);
 const net=main.net===null||spouse.net===null||d.household===2&&d.spouseGross===0&&!d.dependentSpouse?null:main.net+spouse.net;
 const historicIncome=s.statistics['h'+d.household]*s.scenario.singleLine/s.statistics.h1;
 return {householdGross:c.gross+d.spouseGross,netMonthly:net===null?null:net/12,historicalIncomeTarget:historicIncome,incomeTargetMet:c.gross+d.spouseGross>=historicIncome,netTargetMet:d.monthlyNetTarget===0?true:net===null?null:net/12>=d.monthlyNetTarget};
}
function simulate(d,entry,s,t,g){
 validate(d,t);P.validate(g);check(month(entry)&&entry>=d.entryFrom&&entry<=d.entryTo,'Entry outside search range');
 const routes={hsp80:12,hsp70:36,jskip:12},streak={hsp80:0,hsp70:0,jskip:0},first={hsp80:null,hsp70:null,jskip:null},firstPlanning={hsp80:null,hsp70:null,jskip:null};
 let earned=d.initialStandardYen+(d.household===2?d.initialSpouseStandardYen:0),base=d.initialBaseMonths,base2=d.household===2?d.initialSpouseBaseMonths:0;
 const rows=[];
 for(let k=idx(entry);k<=idx(d.end);k++){
  const m=at(k),c=context(d,m,entry,t),p=c.profile,h=c.score,sk=(['master','doctor'].includes(p.education)||p.experience>=t.hsp.jskipYears)&&c.gross>=t.hsp.jskipSalary;
  const qualifies={hsp80:h.hsp80,hsp70:h.hsp70,jskip:sk},ec=economic(d,c,m,s,t);
  const annual=s.policy.base*(base+base2)/480+earned*s.policy.rate/10000;
  const row={month:m,age:p.age,experience:p.experience,gross:c.gross,points:h.points,policy:cp(c.policy),japanese:p.japanese,research:p.research,required70:D.required(p,c.policy,t,70),required80:D.required(p,c.policy,t,80),residenceMonths:k-idx(entry),streakBefore:cp(streak),qualifies,eligible:{},...ec,creditedBaseMonths:base+base2,accruedStandardYen:earned,accruedMonthlyPension:annual/12};
  // Current and preceding completed months must qualify; the entry month alone adds no elapsed residence.
  for(const r of Object.keys(routes)){
   const eligible=qualifies[r]&&streak[r]>=routes[r];row.eligible[r]=eligible;
   if(eligible&&!first[r])first[r]=m;
   if(eligible&&ec.incomeTargetMet&&ec.netTargetMet===true&&!firstPlanning[r])firstPlanning[r]=m;
   streak[r]=qualifies[r]?streak[r]+1:0;
  }
  rows.push(row);
  if(k===idx(d.end))break;
  earned+=creditedMonth(c.gross,d.bonusPercent,d.bonusCount,m,g)+(d.household===2?creditedMonth(d.spouseGross,d.spouseBonusPercent,d.spouseBonusCount,m,g):0);
  if(d.baseCoverage&&p.age>=20&&p.age<60)base=Math.min(480,base+1);
  if(d.household===2&&d.spouseBaseCoverage&&age(d.spouseBirthMonth,m)>=20&&age(d.spouseBirthMonth,m)<60)base2=Math.min(480,base2+1);
 }
 return {entry,entryPoints:rows[0].points,entryRequired80:rows[0].required80,entryHspEligible:rows[0].qualifies.hsp70,entryJskipEligible:rows[0].qualifies.jskip,first,firstPlanning,rows};
}
function search(d,s,t,g){
 validate(d,t);const candidates=[];
 for(let k=idx(d.entryFrom);k<=idx(d.entryTo);k+=d.entryStep){const r=simulate(d,at(k),s,t,g);const {rows,...summary}=r;candidates.push(summary)}
 const paths=['hsp80','hsp70','jskip'];
 const best=Object.fromEntries(paths.map(r=>{const list=candidates.filter(x=>x.first[r]).sort((a,b)=>a.first[r].localeCompare(b.first[r])||a.entry.localeCompare(b.entry));return [r,list.length?{entry:list[0].entry,applicationMonth:list[0].first[r]}:null]}));
 const bestPlanning=Object.fromEntries(paths.map(r=>{const list=candidates.filter(x=>x.firstPlanning[r]).sort((a,b)=>a.firstPlanning[r].localeCompare(b.firstPlanning[r])||a.entry.localeCompare(b.entry));return [r,list.length?{entry:list[0].entry,applicationMonth:list[0].firstPlanning[r]}:null]}));
 return {schemaVersion:1,asOf:t.asOf,snapshot:s.snapshotId,candidates,best,bestPlanning,notes:['Monthly first-day approximation; birthday and milestones effective at month boundary.','Assumes continuous lawful residence and qualifying activity from entry; entry visa not guaranteed.','Route dates are modeled duration/points gates only, not approval dates.','Planning dates additionally test historical household income and optional net target only; no official economic or asset eligibility determination.','Accrued pension is nominal pension entitlement contribution as of month start, not payable immediately. Coverage flags are assumptions; future tax held at 2026 rates.']};
}
return {defaults,validate,context,creditedMonth,simulate,search};
});
