'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),E=require('../src/engine'),H=require('../src/history'),V=require('../src/evidence'),P=require('../src/pension'),D=require('../src/decision'),T=require('../src/timeline');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),json=f=>JSON.parse(read(f)),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex'),check=(v,m)=>{if(!v)throw Error(m)};
function audit(){
 const m=json('data/bundle.json'),pkg=json('package.json');
 check(m.schemaVersion===1&&m.version===pkg.version&&m.status==='stable_software','Bundle/version mismatch');
 const f=m.files;
 check(Object.keys(f).sort().join(',')==='catalog,decision,evidence,pension,policy','Incomplete data bundle');
 for(const p of Object.values(f))check(/^data\/(?:[a-z]+\/)?(?:\d{4}-\d{2}-\d{2}|manifest)\.json$/.test(p),'Unexpected bundle path');
 const s=E.verifySnapshot(json(f.policy)),d=json(f.decision),g=P.validate(json(f.pension)),e=json(f.evidence),c=json(f.catalog);
 check(s.snapshotId===m.baselineId&&s.asOf===m.observationDate&&d.asOf===s.asOf&&g.asOf===s.asOf&&e.baselineId===s.snapshotId&&e.asOf===s.asOf,'Data bundle observation mismatch');
 check(c.defaultId===s.snapshotId,'Catalog default mismatch');
 H.catalog(c,c.snapshots.map(x=>{check(/^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/.test(x.file),'Invalid catalog path');return json('data/'+x.file)}));
 V.validateEvidence(e,s);V.validateCases(json('data/cases/manifest.json'));
 const historical=E.calc(E.defaults(s),s),joint=D.joint(D.defaults(s),s,d,g),timeline=T.search(T.defaults(),s,d,g);
 check(Math.abs(historical.inc-855.796418)<.00001&&Math.abs(historical.req-958.704616)<.00001,'Historical baseline drift');
 check(joint.hsp.points===80&&joint.required.hsp80===900&&timeline.best.hsp80.applicationMonth==='2028-01','Joint/timeline baseline drift');
 const coverage=E.planningCoverage(E.defaults(s),s),savings=E.savingsCoverage(E.defaults(s),s,{years:30},(g,o)=>(g+o)*.75);
 check(Math.abs(coverage.requiredMain-1341)<.00001&&Math.abs(savings.comparison.actual.monthlyGap*10000-8044)<.00001&&Math.abs(savings.comparison.historicalReference.monthlyGap*10000-6975.205)<.00001,'V1.1 baseline drift');
 const pages=require('../src/decorate').pages;
 for(const p of pages){const html=read(p);check(html.includes('JAPAN PR PLANNER / v'+pkg.version)&&html.includes(JSON.stringify({file:p,snapshot:s.snapshotId}))&&html.split('<!-- JPPR_WORKSPACE_BEGIN -->').length===2,'Page metadata mismatch: '+p);check(!/<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bhref\s*=/i.test(html),'External runtime dependency: '+p)}
 const tracked=[...pages,...Object.values(f),'data/bundle.json','data/cases/manifest.json','README.md','docs/RELEASE.md'];
 return {schemaVersion:1,version:m.version,status:m.status,baselineId:m.baselineId,observationDate:m.observationDate,checks:{historicalIncome:historical.inc,historicalPension:historical.req,pensionOnlyMain:coverage.requiredMain,actualMonthlyGapYen:savings.comparison.actual.monthlyGap*10000,historicalMonthlyGapYen:savings.comparison.historicalReference.monthlyGap*10000,historicalBufferedMonthlySavingYen:savings.comparison.historicalReference.requiredSaving*10000/12,hsp80:joint.required.hsp80,first80:timeline.best.hsp80.applicationMonth,pages:pages.length},sha256:Object.fromEntries(tracked.map(p=>[p,hash(p)])),limitations:m.limitations};
}
if(require.main===module)try{console.log(JSON.stringify(audit(),null,2))}catch(err){console.error(err.message);process.exitCode=1}
module.exports={audit};
