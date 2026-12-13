#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),D=require('../src/decision'),s=require('../data/2026-12-13.json'),t=require('../data/decision/2026-12-13.json');
try{const a=process.argv.slice(2);let out;if(a.length===1&&a[0]==='--defaults')out=D.defaults(s);else if(!a.length||a.length===2&&a[0]==='--scenario')out=D.joint(a.length?JSON.parse(fs.readFileSync(a[1],'utf8')):D.defaults(s),s,t);else throw Error('Usage: node scripts/decision.js [--defaults | --scenario FILE]');console.log(JSON.stringify(out,null,2))}catch(e){console.error(e.message);process.exitCode=1}
