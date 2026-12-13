#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),X=require('../src/extract'),c=require('../data/collector/config.json'),e=require('../data/evidence/2026-12-13.json');
try{
 const [mode,...a]=process.argv.slice(2);let result;
 if(mode==='table36'&&a.length===2){result=X.table36(fs.readFileSync(a[0]),JSON.parse(fs.readFileSync(a[1],'utf8')))}
 else if(mode==='archive'&&a.length===1){
  const run=path.resolve(a[0]),r=JSON.parse(fs.readFileSync(path.join(run,'report.json'),'utf8'));
  if(!r||r.schemaVersion!==1||r.baselineId!==e.baselineId||!Array.isArray(r.records))throw Error('Invalid archived report');
  result={schemaVersion:1,baselineId:r.baselineId,observedAt:r.finishedAt,publication:'not_applied',sources:[]};
  for(const rec of r.records){
   if(rec.status==='failed')continue;
   if(!/^[a-f0-9]{64}$/.test(rec.sha256))throw Error('Invalid archive hash');
   const s=c.sources.find(x=>x.id===rec.sourceId);if(!s)throw Error('Unknown source '+rec.sourceId);
   const raw=fs.readFileSync(path.join(run,'objects',rec.sha256+'.bin'));
   result.sources.push({sourceId:s.id,sha256:rec.sha256,...X.htmlHints(s,raw,rec,e)});
  }
 }else throw Error('Usage: node scripts/extract.js archive RUN_DIRECTORY | table36 RAW_CSV MAPPING_JSON');
 console.log(JSON.stringify(result,null,2))
}catch(err){console.error(err.message);process.exitCode=1}
