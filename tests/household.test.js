'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../src/engine'),S=require('../data/2026-12-13.json');
test('household round trip preserves spouse and historical baseline',()=>{
 const initial=E.defaults(S);initial.personal.salary2=120;initial.personal.baseYears2=22;
 let d=structuredClone(initial);d.scenario.household=1;
 const one=E.transitionHousehold(d,initial,null,S,'household');d=one.parameters;d.policy.target=E.automaticTarget(d,S);
 assert.equal(d.personal.adultCount,1);assert.equal(d.scenario.baseCount,1);assert.equal(d.personal.salary2,0);assert.equal(d.personal.baseYears2,0);
 const r=E.calc(d,S);assert.equal(r.inc,500);assert.ok(Math.abs(r.req-500)<1e-8);
 const prev=structuredClone(d);d.scenario.household=2;d=E.transitionHousehold(d,prev,one.spouseDraft,S,'household').parameters;d.policy.target=E.automaticTarget(d,S);
 assert.equal(d.personal.salary2,120);assert.equal(d.personal.baseYears2,22);assert.ok(Math.abs(E.calc(d,S).req-958.704616)<1e-5);
});
test('all household groups compute, with no child pension assumption',()=>{
 for(let n=1;n<=8;n++){const prev=E.defaults(S),d=structuredClone(prev);d.scenario.household=n;const x=E.transitionHousehold(d,prev,null,S,'household').parameters;x.policy.target=E.automaticTarget(x,S);const r=E.calc(x,S);assert.equal(r.h,S.statistics['h'+Math.min(6,n)]);assert.equal(x.personal.adultCount,Math.min(n,2));assert.ok(Number.isFinite(r.combined));}
});
