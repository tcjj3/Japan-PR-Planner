'use strict';
const fs=require('node:fs'),R=require('../src/design-receipt');
try{const a=process.argv.slice(2);let out;if(!a.length)out=R.snapshot();else if(a.length===3&&a[0]==='diff')out=R.compare(JSON.parse(fs.readFileSync(a[1],'utf8')),JSON.parse(fs.readFileSync(a[2],'utf8')));else throw Error('Usage: npm run design:receipt -- [diff BEFORE AFTER]');console.log(JSON.stringify(out,null,2))}catch(e){console.error(e.message);process.exitCode=1}
