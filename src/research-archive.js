'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),R=require('./design-receipt');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),check=(x,m)=>{if(!x)throw Error(m)},encode=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const names=['design-receipt.json','income-series.json','batch-design.json','review-ledger.json','research-tasks.json','dispatch-plan.json'];
const max=16*1024*1024;
function read(p){const st=fs.lstatSync(p);check(st.isFile()&&!st.isSymbolicLink()&&st.size<=max,'Invalid archive file: '+p);return fs.readFileSync(p)}
function directory(p){fs.mkdirSync(p,{recursive:true});check(fs.realpathSync(p)===path.resolve(p),'Symlink directory denied: '+p);return p}
function install(p,b){directory(path.dirname(p));const tmp=p+'.'+crypto.randomBytes(8).toString('hex')+'.tmp';let fd;try{fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,b);fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;try{fs.linkSync(tmp,p)}catch(e){if(e.code!=='EEXIST')throw e;check(read(p).equals(b),'Immutable object mismatch: '+p)}}finally{if(fd!==undefined)fs.closeSync(fd);try{fs.unlinkSync(tmp)}catch(e){if(e.code!=='ENOENT')throw e}}}
function locations(root){const r=directory(path.resolve(root));return {root:r,objects:directory(path.join(r,'objects')),runs:directory(path.join(r,'runs'))}}
function objectPath(l,d){check(hex(d),'Invalid object digest');return path.join(l.objects,d.slice(0,2),d)}
function validateManifest(m){check(m?.schemaVersion===1&&m.project==='Japan-PR-Planner'&&m.retention==='validation'&&m.publication==='not_applied'&&hex(m.id)&&typeof m.sourceCommit==='string'&&/^[a-f0-9]{40}$/.test(m.sourceCommit)&&hex(m.designDigest)&&Array.isArray(m.files)&&m.files.length===names.length,'Invalid manifest');check(m.files.every((x,i)=>x.name===names[i]&&hex(x.sha256)&&Number.isInteger(x.bytes)&&x.bytes>0&&x.bytes<=max),'Invalid members');const {id,...body}=m;check(sha(encode(body))===id,'Manifest hash mismatch');return m}
function store(root,source,sourceCommit){const l=locations(root);check(/^[a-f0-9]{40}$/.test(sourceCommit),'Exact commit required');const contents=names.map(name=>read(path.join(source,name)));const d=R.verify(JSON.parse(contents[0]));const designDigest=JSON.parse(contents[0]).sha256;
 for(let i=1;i<contents.length;i++)JSON.parse(contents[i]);
 const body={schemaVersion:1,project:'Japan-PR-Planner',sourceCommit,asOf:d.asOf,designDigest,retention:'validation',publication:'not_applied',files:names.map((name,i)=>({name,sha256:sha(contents[i]),bytes:contents[i].length}))};
 const m=validateManifest({id:sha(encode(body)),...body});for(let i=0;i<contents.length;i++)install(objectPath(l,m.files[i].sha256),contents[i]);
 install(path.join(l.runs,m.id+'.json'),encode(m));return verify(root,m.id)}
function verify(root,id){check(hex(id),'Invalid run ID');const l=locations(root),m=validateManifest(JSON.parse(read(path.join(l.runs,id+'.json'))));check(m.id===id,'Run identity mismatch');for(const f of m.files){const b=read(objectPath(l,f.sha256));check(b.length===f.bytes&&sha(b)===f.sha256,'Object digest mismatch: '+f.name)}const d=JSON.parse(read(objectPath(l,m.files[0].sha256)));R.verify(d);check(d.sha256===m.designDigest&&d.body.asOf===m.asOf,'Design identity mismatch');return m}
function restore(root,id,out){const m=verify(root,id),l=locations(root),dest=directory(path.resolve(out));for(const f of m.files)install(path.join(dest,f.name),read(objectPath(l,f.sha256)));return m}
function list(root){const l=locations(root);return fs.readdirSync(l.runs).filter(x=>/^[a-f0-9]{64}\.json$/.test(x)).sort().map(x=>verify(root,x.slice(0,-5)))}
module.exports={names,store,verify,restore,list,validateManifest};
