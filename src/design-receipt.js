'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),D=require('./design'),F=require('./feasible'),C=require('./case-discovery');
const root=path.resolve(__dirname,'..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex'),read=p=>fs.readFileSync(path.join(root,p)),check=(x,m)=>{if(!x)throw Error(m)};
const inputs=['data/research/household-income-2025.json','data/research/feasible-models.json','data/research/case-observations-2026.json','data/research/multidimensional-observations.json','data/research/design-config.json','src/design.js','src/feasible.js','src/calibration.js','src/design-receipt.js'];
function snapshot(){
 const bytes=inputs.map(read),[s,c,db,r,d]=bytes.slice(0,5).map(x=>JSON.parse(x.toString('utf8')));
 const body={schemaVersion:1,asOf:db.asOf,inputs:Object.fromEntries(inputs.map((p,i)=>[p,sha(bytes[i])])),grids:{headcount:F.grid(s,c,db,r,{structure:'headcount'}),couple_only:F.grid(s,c,db,r,{structure:'couple_only'})},plans:{model_equal:D.plan(s,c,db,r,d),grid_equal:D.plan(s,c,db,r,d,{weighting:'grid_equal'})},tasks:D.scalarTargets(db,s),publication:'not_applied'};
 return {sha256:sha(JSON.stringify(body)),body};
}
function verify(x){check(x&&x.body?.schemaVersion===1&&x.body.publication==='not_applied'&&x.sha256===sha(JSON.stringify(x.body)),'Receipt digest mismatch');return x.body}
function compare(a,b){const x=verify(a),y=verify(b);check(x.asOf<=y.asOf,'Evidence date regression');return {before:a.sha256,after:b.sha256,changedInputs:[...new Set([...Object.keys(x.inputs),...Object.keys(y.inputs)])].filter(k=>x.inputs[k]!==y.inputs[k]),grids:Object.fromEntries(['headcount','couple_only'].map(k=>[k,D.compareGrids(x.grids[k],y.grids[k])])),publication:'not_applied'}}
function activate(base,tasks,day){check(typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day,'Invalid task date');const active=tasks.tasks.filter(t=>t.priority==='current'||t.priority==='from_2027-04'&&day>='2027-04-01');const config={...base,queries:[...base.queries]};for(const t of active){const id='research_'+t.id,terms=q=>q.normalize('NFKC').trim().split(/\s+/).sort().join(' ');if(!config.queries.some(q=>q.id===id||terms(q.q)===terms(t.query)))config.queries.push({id,q:t.query})}C.validateConfig(config);return {config,activeTaskIds:active.map(t=>t.id),date:day}}
module.exports={snapshot,verify,compare,activate};
