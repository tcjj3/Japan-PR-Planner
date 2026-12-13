'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../src/engine'),S=require('../data/2026-12-13.json'),D=require('../src/decision'),T=require('../data/decision/2026-12-13.json');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' != '+b);
test('958.7 gross can fund pension shortfall through savings; pure route retained',()=>{
 const d=E.defaults(S);d.personal.salary=958.7*13/15;d.personal.bonus=958.7*2/15;
 const r=E.savingsCoverage(d,S,{years:30,monthlyExpense:40},(g,o)=>(g+o)*.75);
 near(r.pureMain,1341);near(r.actual.remaining,(23.7279*12-127.095-907.8*.005481*30)*36);
 near(r.actual.requiredSaving,r.actual.remaining/30);assert.ok(r.actual.feasible);near(r.solution.main,r.incomeFloor);
});
test('missing expense, zero years, asset credit and unsupported net',()=>{
 const d=E.defaults(S);const net=(g,o)=>(g+o)*.75;
 assert.equal(E.savingsCoverage(d,S,{},net).status,'expense_required');
 const zero=E.savingsCoverage(d,S,{years:0,monthlyExpense:40},net);assert.equal(zero.actual.requiredSaving,null);assert.ok(zero.solution.main>=1341);
 d.scenario.assets=1e5;const funded=E.savingsCoverage(d,S,{years:0,monthlyExpense:40},net);near(funded.actual.requiredSaving,0);assert.ok(funded.actual.feasible);
 assert.equal(E.savingsCoverage(d,S,{monthlyExpense:40},()=>null).solution,null);
 assert.equal(E.savingsCoverage(d,S,{monthlyExpense:1000,maxGross:1500},net).solution,null);
});
test('three person pension-only impossible but savings route possible, tax module reuse',()=>{
 const d=E.defaults(S);d.scenario.household=3;d.policy.target=E.automaticTarget(d,S);
 const net=g=>D.employee(g*13/15,g*2/15,2,34,true,T.tax).net;
 const r=E.savingsCoverage(d,S,{years:30,monthlyExpense:40,maxGross:2500},net);assert.equal(r.pureMain,null);assert.ok(r.solution);assert.ok(r.solution.household>=r.incomeFloor);
 const q=E.savingsCoverage(d,S,{target:'policy',monthlyExpense:40,maxGross:2500},net);near(q.incomeFloor,784.5*1.01);
});
