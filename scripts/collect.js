#!/usr/bin/env node
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),C=require('../src/collector'),e=require('../data/evidence/2026-12-13.json'),c=require('../data/collector/config.json');
const repo=path.resolve(__dirname,'..');
const inside=(root,p)=>{const r=path.relative(root,p);return r!==''&&r!=='..'&&!r.startsWith('..'+path.sep)&&!path.isAbsolute(r)};
async function atomic(p,data){const tmp=p+'.tmp-'+require('node:crypto').randomBytes(6).toString('hex');await fs.writeFile(tmp,data,{flag:'wx'});await fs.rename(tmp,p)}
async function main(){
 const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--out'&&args[1]))throw Error('Usage: node scripts/collect.js [--out DIRECTORY]');
 const root=path.resolve(args[1]||path.join(repo,'collector-output'));
 if(root===repo||inside(root,repo)||(inside(repo,root)&&root!==path.join(repo,'collector-output')&&!inside(path.join(repo,'collector-output'),root)))throw Error('Use collector-output/ or a dedicated external directory');
 await fs.mkdir(root,{recursive:true});if(await fs.realpath(root)!==root)throw Error('Symlinked output root not allowed');
 const lock=path.join(root,'.collector.lock'),handle=await fs.open(lock,'wx'),stateFile=path.join(root,'state.json');
 try{
  let previous;try{previous=C.validateState(JSON.parse(await fs.readFile(stateFile,'utf8')))}catch(err){if(err.code!=='ENOENT')throw err;previous=C.emptyState()}
  const runId=new Date().toISOString().replace(/[:.]/g,'-')+'-'+require('node:crypto').randomBytes(4).toString('hex'),run=path.join(root,'runs',runId),objects=path.join(run,'objects');
  await fs.mkdir(objects,{recursive:true});
  const archive=async(body,hash)=>{if(C.sha(body)!==hash)throw Error('Archive digest mismatch');const p=path.join(objects,hash+'.bin');try{await fs.writeFile(p,body,{flag:'wx'})}catch(err){if(err.code!=='EEXIST')throw err;if(C.sha(await fs.readFile(p))!==hash)throw Error('Existing archive digest mismatch')}};
  const {state,report}=await C.collect(c,e,previous,archive);
  await atomic(path.join(run,'report.json'),JSON.stringify(report,null,2)+'\n');
  await atomic(path.join(root,'latest-report.json'),JSON.stringify(report,null,2)+'\n');
  await atomic(stateFile,JSON.stringify(state,null,2)+'\n');
  console.log(JSON.stringify({runId,report:path.join(run,'report.json'),coverage:report.coverage,status:report.status,candidates:report.candidates.length,publication:report.publication},null,2));
  if(report.status!=='complete')process.exitCode=2;
 }finally{await handle.close();await fs.unlink(lock)}
}
main().catch(err=>{console.error(err.message);process.exitCode=1});
