'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),d=JSON.parse(read('data/research/household-income-2025.json')),r=JSON.parse(read('data/research/isa-disclosure-2026.json'));require('../src/research').validate(d,r);
const c=JSON.parse(read('data/research/case-observations-2026.json'));require('../src/calibration').validate(c);
const f=JSON.parse(read('data/research/feasible-models.json')),m=JSON.parse(read('data/research/multidimensional-observations.json'));require('../src/feasible').validateConfig(f);require('../src/feasible').validateObservations(m,c);
const z=JSON.parse(read('data/research/design-config.json'));require('../src/design').validate(z);
const safe=x=>x.replace(/<\/script/gi,'<\\/script');
fs.writeFileSync(path.join(root,'research.html'),read('web/research-template.html').replace('<!-- SCRIPTS -->',()=>['const DATA='+JSON.stringify(d)+';const POLICY='+JSON.stringify(r)+';const CASES='+JSON.stringify(c)+';const FEASIBLE='+JSON.stringify(f)+';const MULTI='+JSON.stringify(m)+';const DESIGN='+JSON.stringify(z)+';',read('src/research.js'),read('src/calibration.js'),read('src/feasible.js'),read('src/design.js'),read('web/research-ui.js')].map(x=>'<script>\n'+safe(x)+'\n</script>').join('\n')));
