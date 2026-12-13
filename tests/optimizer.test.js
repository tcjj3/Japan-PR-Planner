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
