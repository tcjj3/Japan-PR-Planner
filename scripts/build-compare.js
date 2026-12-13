'use strict';
const fs=require('node:fs'),path=require('node:path'),H=require('../src/history');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),m=JSON.parse(read('data/manifest.json'));
if(!Array.isArray(m.snapshots)||m.snapshots.some(r=>!r||typeof r.file!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/.test(r.file)||r.file==='manifest.json'))throw Error('Invalid manifest file path');
const catalog=H.catalog(m,m.snapshots.map(r=>JSON.parse(read('data/'+r.file))));
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
const scripts=['const JPPR_CATALOG='+JSON.stringify(catalog)+';',read('src/engine.js'),read('src/history.js'),read('web/history-ui.js')].map(s=>'<script>\n'+safe(s)+'\n</script>').join('\n');
fs.writeFileSync(path.join(root,'compare.html'),read('web/history-template.html').replace('<!-- BUILD_SCRIPTS -->',()=>scripts));
console.log('Built compare.html');
