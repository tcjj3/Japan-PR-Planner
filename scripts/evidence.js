#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),E=require('../src/evidence'),s=require('../data/2026-12-13.json'),e=require('../data/evidence/2026-12-13.json'),db=require('../data/cases/manifest.json');
try{
 const [cmd='audit',...args]=process.argv.slice(2);let r;
 if(cmd==='audit'&&!args.length){E.validateEvidence(e,s);E.validateCases(db);const counts={};for(const f of e.facts)counts[f.status]=(counts[f.status]||0)+1;r={asOf:e.asOf,baseline:e.baselineId,sources:e.sources.length,counts,facts:e.facts,caseCount:db.cases.length}}
 else if(cmd==='validate-cases'&&args.length===1){const x=E.validateCases(JSON.parse(fs.readFileSync(args[0],'utf8')));r={valid:true,count:x.cases.length}}
 else if(cmd==='cohort'&&args.length===4){r=E.summarize(db,s,{route:args[0],household:Number(args[1]),regime:args[2],asOf:args[3]})}
 else throw Error('Usage: node scripts/evidence.js audit | validate-cases FILE | cohort ROUTE HOUSEHOLD REGIME AS_OF');
 console.log(JSON.stringify(r,null,2))
}catch(e){console.error(e.message);process.exitCode=1}
