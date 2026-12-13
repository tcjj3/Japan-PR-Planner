'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../src/engine'),S=require('../data/2026-12-13.json');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' != '+b);
test('actual income coverage is not historical standard remuneration',()=>{
 const d=E.defaults(S),c=E.planningCoverage(d,S);near(c.requiredMain,1341);near(c.requiredHousehold,1341);near(c.actualMonthly,22.9235);
 const at900=c.curve.find(x=>x.gross===900);near(at900.capped,at900.uncapped);
 const end=c.curve.at(-1);assert.ok(end.capped<end.uncapped);
 d.scenario.household=3;d.policy.target=E.automaticTarget(d,S);assert.equal(E.planningCoverage(d,S).requiredMain,null);
});
test('income constraint and existing spouse income are independent of pension target',()=>{
 const d=E.defaults(S);d.policy.target=0;d.personal.salary2=300;const c=E.planningCoverage(d,S);near(c.requiredMain,855.7964184731385-300);near(c.requiredHousehold,855.7964184731385);
 d.personal.salary2=0;d.policy.target=23.7279;d.personal.capMode=1;assert.ok(E.planningCoverage(d,S).requiredMain<1341);
});
