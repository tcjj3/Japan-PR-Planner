#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),history=require('../src/history'),engine=require('../src/engine');
const dataDir=path.join(__dirname,'../data'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
try{
 const m=read(path.join(dataDir,'manifest.json'));
 if(!Array.isArray(m.snapshots)||m.snapshots.some(r=>!r||typeof r.file!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/.test(r.file)||r.file==='manifest.json'))throw Error('Invalid manifest file path');
 const c=history.catalog(m,m.snapshots.map(r=>read(path.join(dataDir,r.file))));
 const [cmd='list',...args]=process.argv.slice(2);
 let result;
 const pick=id=>history.byId(c,id);
 if(cmd==='list'&&!args.length)result=c.manifest;
 else if(cmd==='as-of'&&args.length===1)result=history.asOf(c,args[0]);
 else if(cmd==='validate'&&args.length===1)result={valid:true,id:history.verify(read(args[0])).snapshotId};
 else if(['compare','compare-file'].includes(cmd)&&(args.length===2||args.length===4&&args[2]==='--scenario')){
  const a=pick(args[0]),b=cmd==='compare'?pick(args[1]):read(args[1]),fixed=args[2]?engine.loadParameters(read(args[3]),a):undefined;
  result=history.compare(a,b,fixed);
 }else throw Error('Usage: node scripts/snapshots.js list | as-of DATE | validate FILE | compare ID ID [--scenario FILE] | compare-file ID FILE [--scenario FILE]');
 console.log(JSON.stringify(result,null,2));
}catch(e){console.error(e.message);process.exitCode=1}
