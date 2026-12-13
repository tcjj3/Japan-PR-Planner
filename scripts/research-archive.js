'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('../src/research-archive'),R=require('../src/design-receipt'),D=require('../src/dispatch-plan');
try{const [cmd,root,arg,extra,...rest]=process.argv.slice(2);if(rest.length)throw Error('Too many arguments');let out;
 if(cmd==='prepare'&&root&&arg&&!extra){const receipt=R.snapshot(),B=require('../src/batch-design'),S=require('../src/income-series'),s=require('../data/research/household-income-2025.json'),c=require('../data/research/feasible-models.json'),d=require('../data/research/design-config.json'),db=require('../data/research/case-observations-2026.json'),r=require('../data/research/multidimensional-observations.json'),series=require('../data/research/income-series.json'),ledger=require('../data/research/discovery-review-ledger.json'),L=require('../src/review-ledger');const batch=B.plan(s,c,db,r,d);fs.mkdirSync(root,{recursive:true});if(fs.realpathSync(root)!==path.resolve(root))throw Error('Symlink output denied');const files=[receipt,S.analyze(series),batch,L.summary(ledger,db),receipt.body.tasks,D.plan(receipt,batch,arg)];for(let i=0;i<A.names.length;i++)fs.writeFileSync(path.join(root,A.names[i]),JSON.stringify(files[i],null,2)+'\n',{flag:'wx'});out={prepared:A.names,designDigest:receipt.sha256,day:arg}}
 else if(cmd==='store'&&root&&arg&&extra)out=A.store(root,arg,extra);
 else if(cmd==='verify'&&root&&arg&&!extra)out=A.verify(root,arg);
 else if(cmd==='restore'&&root&&arg&&extra)out=A.restore(root,arg,extra);
 else if(cmd==='list'&&root&&!arg)out=A.list(root);
 else throw Error('Usage: archive prepare OUT YYYY-MM-DD | store CAS SOURCE COMMIT | verify CAS ID | restore CAS ID OUT | list CAS');
 console.log(JSON.stringify(out,null,2))
}catch(e){console.error(e.message);process.exitCode=1}
