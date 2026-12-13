#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),T=require('../src/timeline'),s=require('../data/2026-12-13.json'),t=require('../data/decision/2026-12-13.json'),g=require('../data/pension/2026-12-13.json');
try{const a=process.argv.slice(2);let d=T.defaults(),entry=null;if(a.length===1&&a[0]==='--defaults'){console.log(JSON.stringify(d,null,2));process.exit(0)}for(let i=0;i<a.length;i++){if(a[i]==='--scenario'&&a[i+1])d=JSON.parse(fs.readFileSync(a[++i],'utf8'));else if(a[i]==='--entry'&&a[i+1])entry=a[++i];else throw Error('Usage: node scripts/timeline.js [--defaults | --scenario FILE] [--entry YYYY-MM]')}console.log(JSON.stringify(entry?T.simulate(d,entry,s,t,g):T.search(d,s,t,g),null,2))}catch(e){console.error(e.message);process.exitCode=1}
