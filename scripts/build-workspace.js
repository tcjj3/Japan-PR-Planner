'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),{pages,decorate}=require('../src/decorate');
const parts={core:read('src/workspace.js'),ui:read('web/workspace-ui.js'),css:read('web/workspace.css'),adapters:JSON.parse(read('web/workspace-adapters.json'))};
const snapshot=JSON.parse(read('data/2026-12-13.json')).snapshotId;
for(const f of pages)fs.writeFileSync(path.join(root,f),decorate(read(f),f,parts,snapshot));
