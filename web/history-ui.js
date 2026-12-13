'use strict';
const H=JPPRHistory,$=id=>document.getElementById(id),C=H.catalog(JPPR_CATALOG.manifest,JPPR_CATALOG.snapshots);
let imported=null,report=null;
const labels={incomeLine:'历史收入参考线 / 年',pensionLine:'历史年金反推标准报酬 / 年',combined:'历史简化综合值 / 年',referenceIncome:'政策参照收入情景 / 年',referenceMonthlyPension:'政策参照月年金',actualMonthlyPension:'个人预计月年金',assetGap:'政策参照资产压力测试缺口',historicAssetGap:'历史规划资产压力测试缺口',requiredMainGross:'按薪酬结构反推主收入 / 年'};
function option(id,name){const o=document.createElement('option');o.value=id;o.textContent=name;return o}
for(const s of C.snapshots){for(const id of ['left','right'])$(id).append(option(s.snapshotId,s.snapshotId+' · '+s.asOf))}
$('left').value=$('right').value=C.manifest.defaultId;
function row(id,values,numeric=false){const tr=document.createElement('tr');values.forEach((v,i)=>{const td=document.createElement('td');td.textContent=v;if(numeric&&i)td.className='num';tr.append(td)});$(id).append(tr)}
const fmt=x=>x===null?'—':x.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const repr=x=>typeof x==='string'?x:JSON.stringify(x);
function render(){
 try{
  const a=H.byId(C,$('left').value),b=$('right').value==='@import'?imported:H.byId(C,$('right').value);
  const r=H.compare(a,b);report=r;$('err').textContent='';$('export').disabled=false;
  $('meta').textContent=a.snapshotId+' → '+b.snapshotId+' · '+a.asOf+' / '+b.asOf;
  $('fixed').textContent='固定家庭人数 '+r.fixed.scenario.household+'；申请日 '+r.fixed.scenario.applicationDate+'；主收入 '+(r.fixed.personal.salary+r.fixed.personal.bonus)+' 万。';
  $('status').textContent='家庭统计：'+r.baselineStatus+' → '+r.candidateStatus;
  $('metrics').replaceChildren();$('changes').replaceChildren();
  for(const [k,v] of Object.entries(r.metrics))row('metrics',[labels[k],fmt(v.before),fmt(v.after),fmt(v.delta)],true);
  if(!r.changes.length)row('changes',['无差异','—','—']);else for(const x of r.changes)row('changes',[x.path,repr(x.before),repr(x.after)]);
 }catch(e){fail(e)}
}
function fail(e){report=null;$('err').textContent=e.message;$('export').disabled=true;for(const id of ['metrics','changes'])$(id).replaceChildren();for(const id of ['meta','fixed','status'])$(id).textContent=''}
$('left').onchange=$('right').onchange=render;
$('lookup').onclick=()=>{try{$('right').value=H.asOf(C,$('date').value).snapshotId;render()}catch(e){fail(e)}};
$('candidate').onchange=async()=>{try{const f=$('candidate').files[0];if(!f)return;if(f.size>1000000)throw Error('文件过大');const s=H.verify(JSON.parse(await f.text()));imported=s;$('right').querySelector('option[value="@import"]')?.remove();$('right').append(option('@import','导入：'+s.snapshotId));$('right').value='@import';render()}catch(e){fail(e)}finally{$('candidate').value=''}};
$('export').onclick=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='jp-pr-planner-comparison.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
render();
