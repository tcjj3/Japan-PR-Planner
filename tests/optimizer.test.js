'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../src/engine'),O=require('../src/optimizer'),D=require('../src/decision'),S=require('../data/2026-12-13.json'),T=require('../data/decision/2026-12-13.json');
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' != '+b);
test('958.7 salary mix can almost eliminate pension gap without raising gross',()=>{
 const d=E.defaults(S);d.personal.salary=958.7*13/15;d.personal.bonus=958.7-d.personal.salary;const before=JSON.stringify(d);
 const x=O.optimizeSalary(d,S,{counts:[2]},(s,b,n)=>D.employee(s,b,n,34,true,T.tax).net);
 near(x.actual.monthlyGap*10000,6975.205);assert.ok(x.bestPension.monthlyGap*10000<1);
 near(x.bestPension.salary+x.bestPension.bonus,958.7);assert.ok(x.bestNet.net>=x.actual.net-1e-8);
 assert.ok(x.bestCash.afterSaving>=x.actual.afterSaving-1e-8);assert.equal(x.bestFeasible,null);assert.equal(JSON.stringify(d),before);
 for(let i=1;i<x.frontier.length;i++){assert.ok(x.frontier[i].net>x.frontier[i-1].net);assert.ok(x.frontier[i].monthlyPension<=x.frontier[i-1].monthlyPension)}
});
test('locked ratio, zero bonus, unsupported tax, and no feasible candidate',()=>{
 const d=E.defaults(S),x=O.optimizeSalary(d,S,{minPercent:0,maxPercent:0,counts:[0],monthlyExpense:40},()=>null);
 assert.equal(x.count,1);assert.equal(x.bestPension.bonus,0);assert.equal(x.bestNet,null);assert.equal(x.bestFeasible,null);
 assert.equal(O.optimizeSalary(d,S,{minPercent:10,maxPercent:20,counts:[0]}).bestPension,null);
 assert.throws(()=>O.optimizeSalary(d,S,{minPercent:60,maxPercent:30}));
});
test('future caps and existing spouse contribution match engine; zero saving term and feasible cash',()=>{
 const d=E.defaults(S);d.personal.capMode=1;d.personal.salary2=300;d.personal.workYears2=20;
 const x=O.optimizeSalary(d,S,{counts:[1,2,3],monthlyExpense:30,savingYears:0},(s,b)=>.75*(s+b+300));
 const z=x.bestPension,q=JSON.parse(JSON.stringify(d));Object.assign(q.personal,{salary:z.salary,bonus:z.bonus,bonusCount:z.count});
 near(E.calc(q,S).actual/12,z.monthlyPension);assert.ok(x.bestFeasible);assert.ok(x.bestFeasible.feasible);
});

test('allocation fixed gross, independent years and minimum main constraint',()=>{
 const d=E.defaults(S);d.personal.salary=1040;d.personal.bonus=160;
 const before=JSON.stringify(d),x=O.optimizeAllocation(d,S,{minMain:900,secondYears:30,monthlyExpense:30},a=>.75*(a.salary+a.bonus+a.salary2+a.bonus2));
 near(x.total,1200);assert.ok(x.bestPension.main>=900);assert.ok(x.bestPension.second<=300);assert.ok(x.bestPension.monthlyPension>x.actual.monthlyPension);
 const z=x.bestPension,q=JSON.parse(before);Object.assign(q.personal,z.personal);near(E.calc(q,S).actual/12,z.monthlyPension);near(z.main+z.second,1200);assert.equal(JSON.stringify(d),before);
 const locked=O.optimizeAllocation(d,S,{secondMode:'none',monthlyExpense:30},()=>900);near(locked.bestPension.second,0);near(locked.bestPension.monthlyPension,x.actual.monthlyPension);
 const free=O.optimizeAllocation(d,S,{secondYears:30},()=>null);assert.ok(free.bestPension);assert.equal(free.bestCash,null);assert.equal(free.bestFeasible,null);
});
test('allocation respects dual expenses, zero term, infeasible ranges and single adult',()=>{
 const d=E.defaults(S);d.personal.salary=1040;d.personal.bonus=160;
 const net=()=>900;
 const x=O.optimizeAllocation(d,S,{minSecond:100,maxSecond:200,secondYears:30,dualExpense:3,monthlyExpense:30,savingYears:0},net);
 near(x.bestPension.extraCost,36);assert.ok(x.bestPension.second>=100&&x.bestPension.second<=200);
 assert.equal(O.optimizeAllocation(d,S,{minMain:1200,minSecond:100},net).count,0);
 d.scenario.household=1;d.scenario.baseCount=1;d.personal.adultCount=1;d.personal.baseYears2=0;
 const one=O.optimizeAllocation(d,S,{},net);assert.equal(one.count,1);near(one.bestPension.second,0);
});

test('substitution separates pension asset demand and existing asset credit',()=>{
 const d=E.defaults(S);d.personal.salary=958.7*13/15;d.personal.bonus=958.7-d.personal.salary;
 const before=JSON.stringify(d),net=p=>.75*(p.salary+p.bonus+p.salary2+p.bonus2);
 const x=O.substitutionAnalysis(d,S,{raise:100,deposit:100,assetReduction:100,monthlyExpense:40},net);
 near(x.actual.monthlyGap*10000,6975.205);near(x.actual.asset,x.actual.monthlyGap*432);
 const raise=x.rows.find(z=>z.key==='raise'),deposit=x.rows.find(z=>z.key==='deposit');
 near(raise.grossDelta,100);near(raise.netDelta,75);assert.ok(raise.assetReduction>78&&raise.assetReduction<80);
 near(deposit.assetReduction,0);near(deposit.remainingReduction,100);near(deposit.monthlyGain,0);
 assert.equal(x.inverse.status,'reachable');assert.ok(x.inverse.raise>125&&x.inverse.raise<128);
 assert.ok(x.inverse.required.remaining<=x.inverse.goal+1e-7);near(x.inverse.savingAlternative,100/30);
 const q=JSON.parse(before);Object.assign(q.personal,x.inverse.required.personal);near(E.calc(q,S).actual/12,x.inverse.required.monthlyPension);
 assert.equal(JSON.stringify(d),before);
});
test('substitution zero saving years, cap unreachable, constraints and no tax',()=>{
 const d=E.defaults(S);d.personal.salary=900;d.personal.bonus=0;d.personal.bonusCount=0;
 const x=O.substitutionAnalysis(d,S,{savingYears:0,secondMode:'none',assetReduction:100},()=>null);
 assert.equal(x.inverse.status,'unreachable');near(x.inverse.maxReduction,0);assert.equal(x.inverse.savingAlternative,null);
 assert.equal(x.rows.find(z=>z.key==='second'),undefined);assert.equal(x.rows.find(z=>z.key==='raise').cashDelta,null);
 d.scenario.assets=100000;assert.equal(O.substitutionAnalysis(d,S,{assetReduction:100}).inverse.status,'exceeds_remaining');
});
test('substitution allocation and salary candidates reproduce engine with fixed target and future caps',()=>{
 const d=E.defaults(S);d.personal.capMode=1;d.personal.salary=1040;d.personal.bonus=160;
 const salary=O.optimizeSalary(d,S,{counts:[2]}).bestPension,allocation=O.optimizeAllocation(d,S,{minMain:900}).bestPension;
 const x=O.substitutionAnalysis(d,S,{salaryCandidate:salary,allocationCandidate:allocation,dualExpense:3,secondRaise:200,savingYears:15},()=>900);
 for(const key of ['mix','allocation','second','years']){const z=x.rows.find(v=>v.key===key),q=JSON.parse(JSON.stringify(d));Object.assign(q.personal,z.personal);near(E.calc(q,S).actual/12,z.monthlyPension)}
 near(x.rows.find(z=>z.key==='second').extraCost,36);near(x.inverse.savingAlternative,100/15);
});

test('joint search varies income mix assets and years together, keeps exact sampled frontier',()=>{
 const d=E.defaults(S),before=JSON.stringify(d);
 const opts={minGross:900,maxGross:1000,grossStep:100,splitStep:100,minMain:700,maxSecond:200,minPercent:0,maxPercent:40,minSecondPercent:0,maxSecondPercent:40,ratioStep:20,mainExtension:1,secondYears:20,assetBudget:100,assetStep:100,monthlyExpense:40};
 const net=x=>.75*(x.salary+x.bonus+x.salary2+x.bonus2);
 const x=O.optimizeJoint(d,S,opts,net);assert.ok(x.count>100);assert.ok(x.frontier.length>0);assert.equal(x.count,Object.values(x.countsByStatus).reduce((a,b)=>a+b,0));
 const vec=z=>[z.gross,z.second,z.addedAssets,z.personal.workYears,z.personal.workYears2,z.saving,-z.afterSaving];
 for(const z of x.frontier){assert.equal(z.status,'feasible');assert.ok(z.main>=700-1e-8&&z.second<=200+1e-8);near(z.gross,z.main+z.second);assert.ok(z.addedAssets<=100);const q=JSON.parse(before);Object.assign(q.personal,z.personal);q.scenario.assets=z.assets;near(E.calc(q,S).actual/12,z.monthlyPension);for(const w of x.frontier){if(w===z)continue;const a=vec(w),b=vec(z);assert.ok(!a.every((v,i)=>v<=b[i]+1e-8)||!a.some((v,i)=>v<b[i]-1e-8))}}
 assert.equal(JSON.stringify(d),before);
});
test('joint conditional, tax unknown, locked second and search budget',()=>{
 const d=E.defaults(S),opts={minGross:958.7,maxGross:958.7,secondMode:'none',minPercent:0,maxPercent:40,ratioStep:10};
 const x=O.optimizeJoint(d,S,opts,()=>750);assert.ok(x.frontier.length);assert.ok(x.frontier.every(z=>z.status==='conditional'&&z.second===0));assert.ok(x.bestPensionAny.monthlyGap*10000<1);
 const u=O.optimizeJoint(d,S,opts,()=>null);assert.equal(u.frontier.length,0);assert.ok(u.bestUnknown);assert.equal(u.countsByStatus.tax_unknown,u.count);
 assert.throws(()=>O.optimizeJoint(d,S,{...opts,candidateLimit:1}),/超过/);
 const y=O.optimizeJoint(d,S,{...opts,monthlyExpense:1000},()=>750);assert.equal(y.frontier.length,0);assert.equal(y.countsByStatus.cash_short,y.count);
});

test('immigration constraint reuses HSP and J-Skip rules, excludes spouse income',()=>{
 const d=E.defaults(S),hd=D.defaults(S),config={route:'hsp80',profile:hd.profile,policy:hd.policy};
 const c=O.immigrationConstraint(S,config,T);
 near(c.required,900);assert.equal(c.evaluate(900).points,80);assert.equal(c.evaluate(899.999).meets,false);
 const opts={minGross:1000,maxGross:1000,splitStep:300,minPercent:0,maxPercent:0,minSecondPercent:0,maxSecondPercent:0,immigration:config,immigrationData:T,monthlyExpense:40};
 const x=O.optimizeJoint(d,S,opts,p=>.75*(p.salary+p.bonus+p.salary2+p.bonus2));
 assert.ok(x.frontier.length);assert.ok(x.countsByStatus.immigration_unmet>0);assert.ok(x.frontier.every(z=>z.main>=900&&z.immigration.meets));assert.ok(x.bestImmigrationUnmet.main<900);
 assert.equal(x.immigration.required,900);assert.equal(x.immigration.asOf,T.asOf);
 // The exact main-income threshold is sampled even when the split step skips it.
 const y=O.optimizeJoint(d,S,{...opts,minSecond:100,maxSecond:100},()=>750);assert.ok(y.frontier.some(z=>z.main===900));
 const shift=O.immigrationConstraint(S,{...config,policy:{mode:'hypothetical_shift',salaryShift:100}},T);near(shift.required,1000);
 const j=O.immigrationConstraint(S,{...config,route:'jskip'},T);near(j.required,2000);assert.equal(j.evaluate(1999).meets,false);assert.equal(j.evaluate(2000).meets,true);
 const impossible=O.immigrationConstraint(S,{...config,route:'jskip',profile:{...hd.profile,education:'bachelor'}},T);assert.equal(impossible.required,null);assert.equal(impossible.evaluate(3000).meets,false);
 assert.throws(()=>O.immigrationConstraint(S,{...config,profile:{...hd.profile,age:NaN}},T));
});
test('HSP default range contains threshold and explicit infeasible range stays unchanged',()=>{
 const d=E.defaults(S),hd=D.defaults(S),config={route:'hsp80',profile:hd.profile,policy:{mode:'hypothetical_shift',salaryShift:100}};
 const opts={secondMode:'none',minPercent:0,maxPercent:0,immigration:config,immigrationData:T};
 const x=O.optimizeJoint(d,S,opts,()=>750);assert.equal(x.best.lowestIncome.main,1000);
 const y=O.optimizeJoint(d,S,{...opts,minGross:900,maxGross:950},()=>750);assert.equal(y.frontier.length,0);assert.equal(y.countsByStatus.immigration_unmet,y.count);
});

test('stress recomputes income pension assets cash and combined risks before frontier filtering',()=>{
 const d=E.defaults(S),net=x=>.75*(x.salary+x.bonus+x.salary2+x.bonus2),before=JSON.stringify(d);
 const opts={minGross:900,maxGross:1200,grossStep:100,secondMode:'none',minPercent:0,maxPercent:0,monthlyExpense:40,stress:{enabled:['income','interruption','expense','retirement'],combined:true}};
 const x=O.optimizeJoint(d,S,opts,net);assert.ok(x.frontier.length);assert.ok(x.robustFrontier.length);
 assert.equal(x.riskCounts.evaluated,x.countsByStatus.feasible);assert.equal(x.riskCounts.all+x.riskCounts.partial+x.riskCounts.none,x.riskCounts.evaluated);
 assert.ok(x.robustFrontier.every(z=>z.stress.all&&z.stress.passed===5));
 assert.ok(x.robustFrontier[0].gross>=x.best.lowestIncome.gross);
 const a=x.actual,r=a.stress.results.find(z=>z.id==='retirement');near(r.asset,a.asset*40/30);
 const loss=a.stress.results.find(z=>z.id==='income');near(loss.gross,720);assert.equal(loss.status,'fail');assert.ok(loss.failures.includes('below_income_floor'));
 assert.equal(a.stress.results.find(z=>z.id==='combined').status,'fail');assert.equal(JSON.stringify(d),before);
});
test('stress HSP policy and unknown taxes never count as passed',()=>{
 const d=E.defaults(S),hd=D.defaults(S),opts={minGross:900,maxGross:1100,grossStep:100,secondMode:'none',minPercent:0,maxPercent:0,immigration:{route:'hsp80',profile:hd.profile,policy:hd.policy},immigrationData:T,monthlyExpense:30,stress:{enabled:['policy'],policyShift:100}};
 const x=O.optimizeJoint(d,S,opts,()=>750);assert.equal(x.robustFrontier[0].main,1000);assert.equal(x.actual.stress.results[0].status,'fail');
 const u=O.optimizeJoint(d,S,{...opts,immigration:null,stress:{enabled:['income'],incomeLoss:10},minGross:1000,maxGross:1000},p=>p.salary+p.bonus<950?null:750);
 assert.equal(u.robustFrontier.length,0);assert.ok(u.riskCounts.unknown>0);
 assert.throws(()=>O.optimizeJoint(d,S,{stress:{enabled:['policy']}}),/HSP/);
 const c=O.optimizeJoint(d,S,{...opts,monthlyExpense:null},()=>750);assert.ok(c.robustFrontier.every(z=>z.stress.conditional===1&&z.stress.passed===0));
});

test('audit: automatic search includes combined policy and income stress threshold; explicit range stays bounded',()=>{
 const d=E.defaults(S),hd=D.defaults(S),opts={secondMode:'none',minPercent:0,maxPercent:0,immigration:{route:'hsp80',profile:hd.profile,policy:hd.policy},immigrationData:T,monthlyExpense:30,stress:{enabled:['income','policy'],incomeLoss:20,policyShift:100,combined:true}};
 const x=O.optimizeJoint(d,S,opts,()=>900);assert.equal(x.searchRange.maxGross,1250);assert.equal(x.robustFrontier[0].main,1250);
 const y=O.optimizeJoint(d,S,{...opts,maxGross:1200},()=>900);assert.equal(y.robustFrontier.length,0);
});
test('audit: risk frontier does not dominate a different stress success pattern just by count',()=>{
 const d=E.defaults(S),opts={minGross:900,maxGross:1200,grossStep:100,splitStep:100,minPercent:0,maxPercent:40,minSecondPercent:0,maxSecondPercent:40,monthlyExpense:40,stress:{enabled:['income','spouse','expense'],combined:true}};
 const x=O.optimizeJoint(d,S,opts,p=>.75*(p.salary+p.bonus+p.salary2+p.bonus2));
 const vec=z=>[z.gross,z.second,z.addedAssets,z.personal.workYears,z.personal.workYears2,z.saving,-z.afterSaving,...z.stress.results.map(r=>['pass','conditional'].includes(r.status)?0:1),z.stress.unknown];
 assert.ok(x.riskFrontier.length);for(const z of x.riskFrontier)for(const w of x.riskFrontier){if(w===z)continue;const a=vec(w),b=vec(z);assert.ok(!a.every((v,i)=>v<=b[i]+1e-8)||!a.some((v,i)=>v<b[i]-1e-8))}
});
test('audit: added assets must stay in engine range',()=>{
 const d=E.defaults(S);d.scenario.assets=100000000;assert.throws(()=>O.optimizeJoint(d,S,{assetBudget:1}),/参数无效/);
});
