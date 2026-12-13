'use strict';
const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const snapshot=JSON.parse(fs.readFileSync(process.argv[2]?path.resolve(process.argv[2]):path.join(root,'data/2026-12-13.json'),'utf8'));require('../src/engine').verifySnapshot(snapshot);
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
const scripts=['const JPPR_SNAPSHOT='+JSON.stringify(snapshot)+';',read('src/engine.js'),'const JPPR_TAX_DATA='+JSON.stringify(JSON.parse(read('data/decision/2026-12-13.json')))+';',read('src/decision.js'),read('src/optimizer.js'),read('web/ui.js')].map(s=>'<script>\n'+safe(s)+'\n</script>').join('\n');
const html=read('web/template.html').replace('<!-- BUILD_SCRIPTS -->',()=>scripts);
const {makePage}=require('../src/planner-pages');for(const [file,opt] of [['index.html',false],['optimizer.html',true]]){fs.writeFileSync(path.join(root,file),makePage(html,opt));console.log('Built '+file)}
