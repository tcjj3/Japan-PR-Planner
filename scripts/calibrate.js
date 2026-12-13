'use strict';
const C=require('../src/calibration'),d=require('../data/research/case-observations-2026.json'),s=require('../data/research/household-income-2025.json'),fs=require('node:fs');
try{const q=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):{};console.log(JSON.stringify(C.evaluate(d,s,q),null,2))}catch(e){console.error(e.message);process.exitCode=1}
