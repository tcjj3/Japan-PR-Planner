'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../src/engine'),S=require('../data/2026-12-13.json');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' != '+b);
test('three person cap, required spouse contribution, assets and distinct targets',()=>{
 const d=E.defaults(S);d.scenario.household=3;d.policy.target=E.automaticTarget(d,S);
 const r=E.reachability(d,S),x=r.results.historical,y=r.results.policy;
 near(r.mainSaturation,2250);near(x.aloneMax/12,25.38995);near(x.secondStandardAtMainMax,300.5135301204725);
 near(x.assetAtMainMax,x.gap*36);assert.ok(x.secondGrossAtMainMax>300&&x.secondGrossAtMainMax<302);near(x.assetAtDualMax,0);near(y.currentGap,0);
 d.scenario.assets=500;near(E.reachability(d,S).results.historical.remainingAtMainMax,Math.max(0,x.assetAtMainMax-500));
});
test('zero bonus, zero years, future cap and single adult',()=>{
 const d=E.defaults(S);d.personal.salary=900;d.personal.bonus=0;d.personal.bonusCount=0;const r=E.reachability(d,S,{years:0,bonusPercent:0,bonusCount:0});
 near(r.mainSaturation,780);assert.equal(r.results.historical.secondGrossAtMainMax,null);
 d.personal.capMode=1;const f=E.reachability(d,S);assert.ok(f.mainMaxEarned>r.mainMaxEarned);near(f.mainSaturation,900);
 d.scenario.household=1;d.scenario.baseCount=1;d.personal.adultCount=1;d.personal.baseYears2=0;d.policy.target=E.automaticTarget(d,S);
 assert.equal(E.reachability(d,S).secondEnabled,false);
});
