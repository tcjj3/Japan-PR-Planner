'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const s=JSON.parse(read('data/2026-12-13.json')),t=JSON.parse(read('data/decision/2026-12-13.json'));const g=JSON.parse(read('data/pension/2026-12-13.json'));require('../src/decision').joint(require('../src/decision').defaults(s),s,t);
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
const scripts=['const JPPR_SNAPSHOT='+JSON.stringify(s)+'; const JPPR_DECISION='+JSON.stringify(t)+'; const JPPR_GRADES='+JSON.stringify(g)+';',read('src/engine.js'),read('src/pension.js'),read('src/decision.js'),read('web/decision-ui.js')].map(s=>'<script>\n'+safe(s)+'\n</script>').join('\n');
fs.writeFileSync(path.join(root,'decision.html'),read('web/decision-template.html').replace('<!-- BUILD_SCRIPTS -->',()=>scripts));
