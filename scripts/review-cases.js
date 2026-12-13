'use strict';
const fs=require('node:fs'),R=require('../src/review-ledger'),x=require('../data/research/discovery-review-ledger.json'),db=require('../data/research/case-observations-2026.json');
try{const a=process.argv.slice(2);let r;if(a.length===0)r=R.summary(x,db);else if(a.length===3&&a[0]==='verify-report')r=R.verifyReport(x,db,a[1],fs.readFileSync(a[2]));else throw Error('Usage: npm run review:cases -- [verify-report BATCH_ID REPORT_JSON]');console.log(JSON.stringify(r,null,2))}catch(e){console.error(e.message);process.exitCode=1}
