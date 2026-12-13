'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const s=JSON.parse(read('data/2026-12-13.json')),t=JSON.parse(read('data/decision/2026-12-13.json')),g=JSON.parse(read('data/pension/2026-12-13.json'));
const T=require('../src/timeline');T.search(T.defaults(),s,t,g);
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
const scripts=['const JPPR_SNAPSHOT='+JSON.stringify(s)+'; const JPPR_DECISION='+JSON.stringify(t)+'; const JPPR_GRADES='+JSON.stringify(g)+';',...['src/engine.js','src/pension.js','src/decision.js','src/timeline.js','web/timeline-ui.js'].map(read)].map(s=>'<script>\n'+safe(s)+'\n</script>').join('\n');
fs.writeFileSync(path.join(root,'timeline.html'),read('web/timeline-template.html').replace('<!-- BUILD_SCRIPTS -->',()=>scripts));
