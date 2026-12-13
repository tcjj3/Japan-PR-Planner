const IS_OPT=document.body.dataset.page==='optimizer';
const $=id=>document.getElementById(id),fmt=(x,n=2)=>x.toLocaleString('zh-CN',{minimumFractionDigits:n,maximumFractionDigits:n}),money=x=>fmt(x)+' 万';const {FIELDS,defaults,validate,calc,loadParameters,exportScenario,verifySnapshot,transitionHousehold,automaticTarget}=JPPR;const SNAP=verifySnapshot(JPPR_SNAPSHOT);const clone=x=>JSON.parse(JSON.stringify(x));const DEFAULT=defaults(SNAP);let state=clone(DEFAULT);try{const saved=localStorage.getItem('jp-pr-planner-v2');const old=localStorage.getItem('jp-pr-planner-v1');if(saved)state=loadParameters(JSON.parse(saved),SNAP);else if(old)state=loadParameters({schemaVersion:1,parameters:JSON.parse(old)},SNAP)}catch{}
let targetMode='auto',spouseDraft=null,incomeMode='total';
const incomeQuick=Object.create(null);
try{const meta=JSON.parse(localStorage.getItem('jp-pr-planner-household-ui')||'null');if(meta){targetMode=meta.mode==='manual'?'manual':'auto';spouseDraft=meta.spouseDraft||null;incomeMode=meta.incomeMode==='detail'?'detail':'total'}else if(Math.abs(state.policy.target-DEFAULT.policy.target)>1e-8)targetMode='manual'}catch{}
function setDerived(d){if(targetMode==='auto')d.policy.target=automaticTarget(d,SNAP);return d}
function syncInputs(forceIncome=false){for(const [group,fs] of Object.entries(FIELDS))for(const [key] of fs){const el=$(group+'-'+key);if(el!==document.activeElement||key==='target'&&targetMode==='auto')el.value=state[group][key]}$('target-mode').value=targetMode;$('policy-target').readOnly=targetMode==='auto';for(const key of ['salary2','bonus2','bonusCount2','workYears2','baseYears2','startMonth2'])$('personal-'+key).disabled=state.personal.adultCount===1;syncIncome(forceIncome)}
function handleInput(group,key){try{const candidate=read(),t=transitionHousehold(candidate,state,spouseDraft,SNAP,group==='scenario'&&key==='household'?'household':key);const next=validate(setDerived(t.parameters));state=next;spouseDraft=t.spouseDraft;if(group==='personal'&&['salary','bonus'].includes(key))incomeMode='detail';$('error').textContent='';$('income-error').textContent='';syncInputs();render();persist()}catch(e){$('error').textContent=e.message+'；结果保留上次有效输入。'}}
for(const [group,fs] of Object.entries(FIELDS)){let holder=$(group==='statistics'?'stats':group);for(const [key,label,type,min,max,step] of fs){let l=document.createElement('label');l.className='field';let t=document.createElement('span');t.textContent=label;l.append(t);let input=document.createElement(type==='select'?'select':'input');input.id=group+'-'+key;if(type==='select'){for(const [v,txt] of min){let o=document.createElement('option');o.value=v;o.textContent=txt;input.append(o)}}else{input.type=type;if(type==='number'){input.min=min;input.max=max;input.step=step}}input.addEventListener('input',()=>handleInput(group,key));l.append(input);holder.append(l)}}
function read(){let d={};for(const [group,fs] of Object.entries(FIELDS)){d[group]={};for(const [key,label,type] of fs){let v=$(group+'-'+key).value;d[group][key]=type==='text'?v:v.trim()===''?NaN:Number(v)}}return d}function fill(){for(const [group,fs] of Object.entries(FIELDS))for(const [key] of fs)$(group+'-'+key).value=state[group][key];$('error').textContent='';$('income-error').textContent='';syncInputs(true);render()}function persist(){try{localStorage.setItem('jp-pr-planner-v2',JSON.stringify(exportScenario(state,SNAP)));localStorage.setItem('jp-pr-planner-household-ui',JSON.stringify({mode:targetMode,spouseDraft,incomeMode}))}catch{}persistPlannerSettings()}

function incomeRatio(a=state.personal){const g=a.salary+a.bonus;return g?a.bonus/g:0}
function syncIncome(force=false){
 const a=state.personal,g=a.salary+a.bonus,r=incomeRatio(a),put=(id,value)=>{if(force||$(id)!==document.activeElement)$(id).value=String(Number(value.toFixed(12)))};
 put('income-gross',g);put('income-bonus-percent',r*100);
 $('income-bonus-percent').disabled=g===0;
 $('income-mode').value=incomeMode;
 $('income-control').dataset.mode=incomeMode;
 $('income-mode-note').textContent=incomeMode==='total'?'总年薪模式：修改总额或奖金占比，即时拆分工资与奖金；也可直接编辑下方明细。':'工资奖金明细模式：修改下方工资或奖金，即时汇总总年薪及占比；也可直接修改上方总额。';
 $('income-split-preview').textContent='全年工资 '+money(a.salary)+' ＋ 全年奖金 '+money(a.bonus)+' ＝ 主收入 '+money(g)+'；家庭收入 '+money(g+(a.adultCount===2?a.salary2+a.bonus2:0))+'。';
}
function applyIncome(gross,ratio,{quick=false}={}){
 if(!Number.isFinite(gross)||gross<0||gross>200000||!Number.isFinite(ratio)||ratio<0||ratio>1)throw Error('总年薪或奖金占比超出范围');
 if(quick)gross=Math.ceil(gross*10000-1e-8)/10000;
 const d=read(),a=d.personal;
 // Keep the ratio exact; no rounding of the two model inputs.
 a.bonus=gross*ratio;a.salary=gross-a.bonus;
 if(a.bonus>0&&!a.bonusCount)throw Error('有奖金时请先将主收入奖金月份数设为1–3');
 const next=validate(setDerived(d));
 state=next;incomeMode='total';
 $('personal-salary').value=String(a.salary);$('personal-bonus').value=String(a.bonus);
 $('error').textContent='';$('income-error').textContent='';
 syncInputs(quick);render();persist();
}
function changeIncome(which){
 try{
 const field=$(which==='gross'?'income-gross':'income-bonus-percent');
 if(field.value.trim()==='')throw Error('请填写'+(which==='gross'?'总年薪':'奖金占比'));
 const value=Number(field.value);
 applyIncome(which==='gross'?value:state.personal.salary+state.personal.bonus,which==='gross'?incomeRatio():value/100);
 }catch(e){$('income-error').textContent=e.message+'；结果仍为上次有效输入。'}
}
function setIncomeQuick(key,label,value,reason='当前结构不可达'){
 const button=$('income-use-'+key);
 const usable=typeof value==='number'&&Number.isFinite(value)&&value>=0&&value*(1-incomeRatio())<=100000&&value*incomeRatio()<=100000;
 incomeQuick[key]=usable?value:null;button.disabled=!usable;
 button.textContent=label+' · '+(usable?money(value):value===null?reason:'超出输入范围');
}
$('income-mode').onchange=()=>{incomeMode=$('income-mode').value;syncIncome(true);$('income-error').textContent='';persist()};
$('income-gross').addEventListener('input',()=>changeIncome('gross'));
$('income-bonus-percent').addEventListener('input',()=>changeIncome('ratio'));
for(const key of ['floor','historical','pure','savings'])$('income-use-'+key).onclick=()=>{
 try{const g=incomeQuick[key];if(g===null||g===undefined)return;applyIncome(g,incomeRatio(),{quick:true})}catch(e){$('income-error').textContent=e.message+'；未应用参考收入。'}
};

function render(){const d=state,r=calc(d,SNAP),p=d.policy,s=d.scenario;for(const [id,v] of Object.entries({incomeLine:r.inc,pensionLine:r.req,combined:r.combined,officialIncome:r.h,officialPension:r.policyAnnual/12,actualPension:r.actual/12,shortfall:r.short/12,assetGap:r.assetGap,historicAssetGap:r.historicAssetGap}))$(id).textContent=money(v);const other=d.personal.adultCount===2?d.personal.salary2+d.personal.bonus2:0;setIncomeQuick('floor','家庭收入参考线',Math.max(0,r.inc-other));setIncomeQuick('historical','历史规划综合值',Math.max(0,r.combined-other));$('grossLine').textContent=r.g===null?'当前结构不可达':money(r.g);$('kText').textContent='倍率 k = '+fmt(r.k,6);$('formula').textContent=`年金反推 = (12 × ${fmt(p.target,4)} − ${fmt(r.base,4)}) ÷ (${p.rate} × ${p.refYears})；家庭收入线 = ${r.h} × ${fmt(r.k,6)}。`;renderCoverage();$('detail').textContent=`实际家庭税前收入 ${money(r.gross)}；参照收入假设 ${money(r.h*s.policyFactor)}；主/副累计标准报酬 ${money(r.acc1)} / ${money(r.acc2)}（参保期间累计）。${r.gross>r.h?'当前情景收入高于所填平均值':'当前情景收入未高于所填平均值'}，不代表审查结论。`;$('effective').textContent=`申请日 ${s.applicationDate}，年龄 ${s.age}：收入新标准${r.incomeEffective?'已进入适用期':'尚未进入适用期'}；完整新指南${r.pensionEffective?'已进入计划适用期':'尚未进入计划适用期'}。资产实际填报 ${money(s.assets)}；年龄相关官方资产金额未知，本工具不判定达标。`;let body=$('assetRows');body.replaceChildren();for(const [label,gap] of [['政策参照差额',r.short],['历史规划差额',r.historicShort]]){let tr=document.createElement('tr');for(const v of [label,money(gap*s.assetYears),money(gap*s.assetYears*(1+s.buffer/100))]){let td=document.createElement('td');td.textContent=v;tr.append(td)}body.append(tr)}renderReachability();renderSavings()}


function renderCoverage(){
 const c=JPPR.planningCoverage(state,SNAP),m=v=>v===null?'当前结构不可达':money(v);
 setIncomeQuick('pure','纯年金覆盖线（历史目标）',c.requiredMain);
 $('coverage-main').textContent=m(c.requiredMain);$('coverage-household').textContent=m(c.requiredHousehold);
 $('coverage-gap').textContent=c.requiredMain===null?'需改变参保结构或补足年金':money(Math.max(0,c.requiredMain-c.actualMain));
 $('coverage-detail').textContent='主收入至少满足家庭收入线 '+money(c.incomeMain)+' 与年金线 '+m(c.pensionMain)+'，取较大值；当前副收入 '+money(c.other)+' 固定不变。当前主收入 '+money(c.actualMain)+'，当前家庭月年金 '+money(c.actualMonthly)+'，目标 '+money(c.target)+'。'+(c.requiredMain===null?'当前结构无法仅靠增加主收入覆盖两条历史规划线。':'此为模型覆盖下限，未加额外安全余量。');
 const root=$('bars');root.replaceChildren();const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 560 295');svg.setAttribute('role','img');svg.setAttribute('aria-label','同一税前年薪下无封顶理论年金与含封顶实际情景年金的对比');svg.style.width='100%';svg.style.height='auto';
 const W=560,H=295,L=58,R=18,T=20,B=45, xmax=Math.max(...c.curve.map(v=>v.gross),1), ymax=Math.max(c.target,...c.curve.map(v=>Math.max(v.uncapped,v.capped)),1)*1.08;
 const X=v=>L+v/xmax*(W-L-R),Y=v=>H-B-v/ymax*(H-T-B);
 function node(tag,attrs,text){const q=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))q.setAttribute(k,String(v));if(text!==undefined)q.textContent=text;svg.append(q);return q}
 for(let i=0;i<=4;i++){const y=ymax*i/4;node('line',{x1:L,x2:W-R,y1:Y(y),y2:Y(y),stroke:'var(--line)'});node('text',{x:L-8,y:Y(y)+4,'text-anchor':'end',fill:'var(--muted)','font-size':11},fmt(y,1))}
 for(let i=0;i<=4;i++){const x=xmax*i/4;node('text',{x:X(x),y:H-B+17,'text-anchor':'middle',fill:'var(--muted)','font-size':11},fmt(x,0))}
 node('text',{x:W/2,y:H-7,'text-anchor':'middle',fill:'var(--muted)','font-size':12},'主收入税前年薪（万日元/年）');
 node('line',{x1:L,x2:W-R,y1:Y(c.target),y2:Y(c.target),stroke:'var(--muted)','stroke-dasharray':'4 4','stroke-width':1.5});
 for(const [key,color,dash] of [['uncapped','var(--muted)','6 4'],['capped','var(--accent)','']])node('polyline',{points:c.curve.map(v=>X(v.gross)+','+Y(v[key])).join(' '),fill:'none',stroke:color,'stroke-width':key==='capped'?3:2,'stroke-dasharray':dash,'stroke-linejoin':'round'});
 if(c.requiredMain!==null){node('line',{x1:X(c.requiredMain),x2:X(c.requiredMain),y1:Y(0),y2:Y(c.target),stroke:'var(--accent)','stroke-dasharray':'3 4'});const point=c.curve.find(v=>Math.abs(v.gross-c.requiredMain)<1e-5);if(point)node('circle',{cx:X(point.gross),cy:Y(point.capped),r:4,fill:'var(--accent)'})}
 root.append(svg);
 const body=$('coverage-rows');body.replaceChildren();const selected=[500,900,1000,c.actualMain,c.requiredMain,c.saturation].filter(v=>v!==null&&Number.isFinite(v)).sort((a,b)=>a-b).filter((v,i,all)=>!i||v-all[i-1]>1e-6);
 // Exact samples use the same calculation functions as the curve.
 const a=state.personal,p=state.policy,ratio=a.salary+a.bonus?a.bonus/(a.salary+a.bonus):0;
 const fixed=c.actualMonthly*12-JPPR.accumulated(a.salary,a.bonus,a.bonusCount,a.workYears,p,a.capMode,a.startMonth,SNAP)*p.rate;
 for(const gross of selected){const uncapped=(fixed+gross*p.rate*a.workYears)/12,capped=(fixed+JPPR.accumulated(gross*(1-ratio),gross*ratio,a.bonusCount,a.workYears,p,a.capMode,a.startMonth,SNAP)*p.rate)/12;const tr=document.createElement('tr');for(const v of [money(gross),money(uncapped),money(capped),money(Math.max(0,c.target-capped))]){const td=document.createElement('td');td.textContent=v;tr.append(td)}body.append(tr)}
}

function renderReachability(){
 const s=state.scenario,p=state.policy,a=state.personal;
 const opts={};for(const [id,key] of [['reach-years','years'],['reach-ratio','bonusPercent'],['reach-count','bonusCount']]){const v=$(id).value;if(v!=='')opts[key]=Number(v)}
 try{
 const rr=JPPR.reachability(state,SNAP,opts),x=rr.results[$('reach-target').value],m=v=>money(v/12),g=v=>v===null?'不可达':money(v);
 $('reach-years').placeholder=String(rr.secondYears);$('reach-ratio').placeholder=fmt(rr.secondRatio*100,2);$('reach-count').placeholder=String(rr.secondCount);
 for(const id of ['reach-years','reach-ratio','reach-count'])$(id).disabled=!rr.secondEnabled;
 const items={'reach-max':m(x.aloneMax),'reach-fixed':m(x.withCurrent),'reach-gap':m(x.gap),'reach-dual':rr.secondEnabled?m(x.dualMax):'未配置第二人','reach-second-standard':x.secondStandardAtMainMax===null?'—':money(x.secondStandardAtMainMax),'reach-second-gross':rr.secondEnabled?g(x.secondGrossAtMainMax):'未配置第二人','reach-asset-actual':money(x.assetAtActual),'reach-asset-max':money(x.assetAtMainMax),'reach-asset-fixed':money(x.assetAtCurrentSpouseMax),'reach-asset-dual':rr.secondEnabled?money(x.assetAtDualMax):'—','reach-remaining':money(x.remainingAtMainMax),'reach-remaining-dual':rr.secondEnabled?money(x.remainingAtDualMax):'—'};
 for(const [id,v] of Object.entries(items))$(id).textContent=v;
 $('reach-detail').textContent='目标 '+m(x.target)+'/月；主收入达到封顶的税前年薪约 '+g(Number.isFinite(rr.mainSaturation)?rr.mainSaturation:null)+'（维持现有工资/奖金比例 '+fmt((1-rr.mainRatio)*100,2)+'% / '+fmt(rr.mainRatio*100,2)+'%）；主收入参保 '+rr.mainYears+' 年；第二人假设 '+rr.secondYears+' 年、奖金 '+fmt(rr.secondRatio*100,2)+'%、每年 '+rr.secondCount+' 个奖金月份。基础年金保持个人情景不变；单收入情景排除第二人厚生年金；固定副收入情景保留当前副收入权益。'+(rr.secondEnabled?'第二人最低税前年薪以替换其当前收入后的总贡献计算。':'若要模拟第二收入者，请先将实际年金测算人数设为2。')+' 当前家庭收入倍率缺口 '+money(Math.max(0,rr.householdIncomeTarget-rr.currentIncome))+'，与年金缺口独立。';
 const body=$('reach-rows');body.replaceChildren();
 for(const row of x.rows){const tr=document.createElement('tr');for(const v of [money(row.gross),m(row.mainMonthly),rr.secondEnabled?g(row.secondRequired):'—',money(row.assetSingle),rr.secondEnabled?money(row.assetWithSecond):'—',rr.secondEnabled&&row.incomeGap!==null?money(row.incomeGap):'—']){const td=document.createElement('td');td.textContent=v;tr.append(td)}body.append(tr)}
 $('reach-error').textContent='';$('reach-output').hidden=false;
 }catch(e){$('reach-error').textContent=e.message;$('reach-output').hidden=true}
}
for(const id of ['reach-target','reach-years','reach-ratio','reach-count'])$(id).addEventListener('input',renderReachability);


const savingsIds=['save-target','save-years','save-expense','save-taxmode','save-netratio','save-mainage','save-spouseage','save-dependent'];
function renderSavings(){
 invalidateJoint();
 setIncomeQuick('savings','年金＋储蓄覆盖线',null,'待计算');
 try{
 const a=state.personal,s=state.scenario,mode=$('save-taxmode').value,t=JPPR_TAX_DATA.tax;
 const raw=$('save-expense').value,years=$('save-years').value===''?NaN:Number($('save-years').value),expense=raw===''?null:Number(raw);
 const ratio=a.salary+a.bonus?a.bonus/(a.salary+a.bonus):0,netRatio=Number($('save-netratio').value)/100;
 const age=Number($('save-mainage').value),age2=Number($('save-spouseage').value),dependent=$('save-dependent').value==='yes';
 if(mode==='manual'&&($('save-netratio').value===''||!Number.isFinite(netRatio)||netRatio<0||netRatio>1))throw Error('税后收入比例须在0–100%之间');
 if(mode==='tax'&&([$ ('save-mainage').value,$('save-spouseage').value].some(v=>v==='')||![age,age2].every(v=>Number.isInteger(v)&&v>=18&&v<=64)))throw Error('税后估算年龄须为18–64岁');
 $('save-netratio').disabled=mode!=='manual';for(const id of ['save-mainage','save-spouseage','save-dependent'])$(id).disabled=mode!=='tax';
 const other=a.adultCount===2?a.salary2+a.bonus2:0;
 const mixNet=(salary,bonus,count)=>{
  if(mode==='manual')return (salary+bonus+other)*netRatio;
  if(a.adultCount===2&&(other===0&&!dependent||other>0&&dependent))return null;
  const x=JPPRDecision.employee(salary,bonus,count,age,a.adultCount===2&&dependent,t);
  const y=other===0?{net:0}:JPPRDecision.employee(a.salary2,a.bonus2,a.bonusCount2,age2,false,t);
  return x.net===null||y.net===null?null:x.net+y.net;
 };
 const netAt=g=>mixNet(g*(1-ratio),g*ratio,a.bonusCount);
 const x=JPPR.savingsCoverage(state,SNAP,{years,monthlyExpense:expense,target:$('save-target').value,maxGross:mode==='tax'?t.grossMax:5000},netAt),v=x.actual,q=x.solution;
 setIncomeQuick('savings','年金＋储蓄覆盖线',q?q.main:null,x.status==='expense_required'?'请填写生活费':'暂无可行解');
 const m=n=>n===null?'—':money(n),monthly=n=>n===null?'—':fmt(n*10000/12,0)+' 日元',yen=n=>fmt(n*10000,0)+' 日元';
 const rawAsset=z=>z.rawAsset,rawSaving=z=>z.rawSaving;
 const savingsText=n=>n===null?'积累期为0，无法继续积累':monthly(n);
 $('save-current-main').textContent=money(v.main);$('save-current-household').textContent=money(v.household);
 $('save-scenario-context').textContent='当前家庭 '+s.household+' 人；主收入工资 '+money(a.salary)+'，奖金 '+money(a.bonus)+'；固定副收入 '+money(x.other)+'。以下三种情景使用同一薪酬比例、参保条件、目标年金与储蓄参数，自动更新，不修改实际收入。';
 for(const [key,z] of Object.entries(x.comparison)){
  const prefix='save-compare-'+key+'-';
  const values=z?{main:money(z.main),household:money(z.household),pension:yen(z.monthlyPension),gap:yen(z.monthlyGap),raw:savingsText(z.rawSaving),buffered:savingsText(z.requiredSaving),assets:money(z.remaining),status:expense===null?'待填写生活费':z.net===null?'税后未知':z.feasible?'组合可行':'组合未覆盖'}:{main:'当前结构不可达',household:'—',pension:'—',gap:'—',raw:'—',buffered:'—',assets:'—',status:'纯年金路径不可达'};
  for(const [field,value] of Object.entries(values))$(prefix+field).textContent=value;
 }
 $('save-reference-note').textContent='历史规划参考收入取第04区历史规划综合值 '+money(x.historicalReferenceHousehold)+'，并扣除固定副收入后作为主收入候选；该值不是含封顶的保证线。纯年金情景按本区所选目标实时反推。';
 const values={'save-pure':x.pureMain===null?'纯年金不可达':money(x.pureMain),'save-combined':q?money(q.main):x.status==='expense_required'?'请填写生活费':x.status==='tax_unavailable_or_outside_search'?'税后未支持 / 超出范围':'搜索范围内无可行解','save-household':q?money(q.household):'—','save-pension-target':yen(x.target),'save-pension-actual':yen(v.monthlyPension),'save-pension-gap':yen(v.monthlyGap),'save-asset-raw':m(rawAsset(v)),'save-monthly-raw':savingsText(rawSaving(v)),'save-required':m(v.remaining),'save-monthly':savingsText(v.requiredSaving),'save-surplus':m(v.surplus),'save-net':m(v.net),'save-remaining':m(v.assetShort),'save-at-solution':q?monthly(q.requiredSaving):'—'};
 for(const [id,value] of Object.entries(values))$(id).textContent=value;
 $('save-detail').textContent='目标家庭月年金 '+money(x.target)+'；家庭收入参考线 '+money(x.incomeFloor)+'；已有资产 '+money(s.assets)+'；积累 '+years+' 年，退休覆盖 '+s.assetYears+' 年，安全余量 '+s.buffer+'%。'+(mode==='tax'?'税后复用2026东京雇员年化模型：个人正收入660–2500万，儿童扣除及未来税率未建模；不支持的税后返回空值，可切换手动比例。':'税后收入按家庭税前年收入乘自填比例估计。')+(q?' 搜索采用收入参考下限及整数万步长，固定副收入，不是所有家庭结构的全局最优。':'')+' 资产按退休时需要的储备计算，不代表申请时已持有资产。';
 const body=$('save-rows');body.replaceChildren();
 for(const z of x.rows){const tr=document.createElement('tr');for(const w of [money(z.main),money(z.monthlyPension),yen(z.monthlyGap),money(z.remaining),savingsText(rawSaving(z)),savingsText(z.requiredSaving),m(z.net),m(z.surplus),expense===null?'待填生活费':z.net===null?'税后未知':z.feasible?'可行':'未覆盖']){const td=document.createElement('td');td.textContent=w;tr.append(td)}body.append(tr)}
 $('save-error').textContent='';$('save-output').hidden=false;
 if(!IS_OPT)return;
 const opts={savingYears:years,monthlyExpense:expense,target:$('save-target').value};
 renderOptimizer(opts,mixNet);
 const householdNet=person=>{
  const main=person.salary+person.bonus,second=person.salary2+person.bonus2;
  if(mode==='manual')return (main+second)*netRatio;
  // Working spouse uses independent employee estimates; a nonworking spouse uses the explicit dependent assumption.
  if(a.adultCount===2&&(second===0&&!dependent||main===0&&second>0))return null;
  const x=JPPRDecision.employee(person.salary,person.bonus,person.bonusCount,age,a.adultCount===2&&second===0&&dependent,t);
  const y=second===0?{net:0}:JPPRDecision.employee(person.salary2,person.bonus2,person.bonusCount2,age2,false,t);
  return x.net===null||y.net===null?null:x.net+y.net;
 };
 renderAllocation(opts,householdNet);
 renderEfficiency(opts,householdNet);
 jointContext={opts,netAt:householdNet};syncJointDefaults();
 }catch(e){$('save-error').textContent=e.message;$('save-output').hidden=true;clearOptimizer('第07区参数无效：'+e.message);clearAllocation('第07区参数无效：'+e.message);clearEfficiency('第07区参数无效：'+e.message);jointContext=null;invalidateJoint('第07区参数无效：'+e.message)}
}

const optimizerIds=['opt-min','opt-max','opt-counts'];
let optimizerResult=null;
function clearOptimizer(message){optimizerResult=null;$('opt-error').textContent=message;$('opt-output').hidden=true}
function renderOptimizer(baseOptions,netAt){
 try{
  const lo=$('opt-min').value,hi=$('opt-max').value;
  if(lo===''||hi==='')throw Error('请填写奖金比例范围');
  const countMode=$('opt-counts').value,counts=countMode==='locked'?[state.personal.bonusCount]:[0,1,2,3];
  const x=JPPROptimizer.optimizeSalary(state,SNAP,{...baseOptions,minPercent:Number(lo),maxPercent:Number(hi),counts},netAt);
  optimizerResult=x;
  const body=$('opt-rows');body.replaceChildren();
  const m=v=>v===null?'—':money(v),yen=v=>fmt(v*10000,0)+' 円',saving=v=>v===null?'不可积累':yen(v/12);
  const status=z=>x.expense===null?'待填写生活费':z.net===null?'税后未知':z.feasible?'可行':'未覆盖';
  function add(label,z,apply){
   const tr=document.createElement('tr');
   const vals=z?[label,m(z.salary),m(z.bonus),fmt(z.percent,3)+'%',String(z.count),yen(z.monthlyPension),yen(z.monthlyGap),m(z.net),saving(z.requiredSaving),m(z.afterSaving),m(z.surplus),status(z)]:[label,...Array(11).fill('—')];
   for(const v of vals){const td=document.createElement('td');td.textContent=v;tr.append(td)}
   const td=document.createElement('td');
   if(z&&apply){const b=document.createElement('button');b.type='button';b.textContent='应用';b.dataset.optApply=apply;b.onclick=()=>applyOptimized(apply);td.append(b)}
   tr.append(td);body.append(tr);
  }
  add('当前薪酬结构',x.actual);
  for(const [label,k] of [['年金最高','bestPension'],['税后收入最高','bestNet'],['税后扣必要储蓄余额最高','bestCash'],['现金流可行的最高余额','bestFeasible']])add(label,x[k],k);
  $('opt-summary').textContent='固定主年薪 '+money(x.actual.gross)+'；家庭年收入 '+money(x.householdGross)+'；目标月年金 '+yen(x.target)+'；搜索 '+x.count+' 个候选，其中 '+x.taxSupported+' 个税后估算可用。年金／税后双目标非支配候选 '+x.frontier.length+' 个。'+(x.householdGross+1e-8<x.incomeFloor?' 当前家庭收入低于所选参考线。':'');
  const fb=$('opt-frontier');fb.replaceChildren();const sampled=x.frontier.length<=12?x.frontier:Array.from({length:12},(_,i)=>x.frontier[Math.round(i*(x.frontier.length-1)/11)]);
  for(const z of sampled){const tr=document.createElement('tr');for(const v of [fmt(z.percent,3)+'%',String(z.count),yen(z.monthlyPension),m(z.net),saving(z.requiredSaving),m(z.afterSaving)]){const td=document.createElement('td');td.textContent=v;tr.append(td)}fb.append(tr)}
  $('opt-error').textContent=x.count?'':'当前约束范围内无候选';$('opt-output').hidden=false;
 }catch(e){clearOptimizer(e.message)}
}
function applyOptimized(key){
 try{
  const z=optimizerResult?.[key];if(!z)throw Error('候选已失效，请重新计算');
  const d=read();Object.assign(d.personal,{salary:z.salary,bonus:z.bonus,bonusCount:z.count});
  state=validate(setDerived(d));incomeMode='total';fill();persist();
  $('opt-applied').textContent='已应用 '+money(z.salary)+' 工资＋'+money(z.bonus)+' 奖金，奖金月份 '+z.count+'；第03–07区已刷新。';
 }catch(e){$('opt-applied').textContent='应用失败：'+e.message}
}
for(const id of optimizerIds)$(id).addEventListener('input',renderSavings);


const allocationIds=['alloc-mode','alloc-main-min','alloc-second-min','alloc-second-max','alloc-years','alloc-ratio','alloc-count','alloc-extra'];
let allocationResult=null;
function clearAllocation(message){allocationResult=null;$('alloc-error').textContent=message;$('alloc-output').hidden=true}
function renderAllocation(baseOptions,netAt){
 try{
  const readOpt=(id,optional=false)=>{const v=$(id).value;if(v===''){if(optional)return undefined;throw Error('请填写收入分配约束')}return Number(v)};
  const opts={...baseOptions,secondMode:$('alloc-mode').value,minMain:readOpt('alloc-main-min'),minSecond:readOpt('alloc-second-min'),maxSecond:readOpt('alloc-second-max',true),secondYears:readOpt('alloc-years',true),secondPercent:readOpt('alloc-ratio',true),secondCount:readOpt('alloc-count',true),dualExpense:readOpt('alloc-extra')};
  const x=JPPROptimizer.optimizeAllocation(state,SNAP,opts,netAt);allocationResult=x;
  $('alloc-second-max').placeholder=String(x.total);$('alloc-years').placeholder=String(x.secondYears);$('alloc-ratio').placeholder=fmt(x.secondRatio*100,3);$('alloc-count').placeholder=String(x.secondCount);
  $('alloc-summary').textContent='固定家庭税前年收入 '+money(x.total)+'；主收入奖金比例 '+fmt(x.mainRatio*100,2)+'%，副收入假设 '+fmt(x.secondRatio*100,2)+'% / '+x.secondCount+' 个奖金月份 / '+x.secondYears+' 年厚生年金；双收入额外生活费 '+money(x.extra)+'/月。搜索 '+x.count+' 个候选，税后可用 '+x.taxSupported+' 个，年金—税后非支配 '+x.frontier.length+' 个。'+(!x.has2?' 当前仅配置一名成人，副收入只能为0。':'')+(x.total+1e-8<x.incomeFloor?' 家庭收入低于目标参考线。':'');
  const m=v=>v===null?'—':money(v),yen=v=>fmt(v*10000,0)+' 円',saving=v=>v===null?'不可积累':yen(v/12);
  const body=$('alloc-rows');body.replaceChildren();
  function row(label,z,key){
   const tr=document.createElement('tr');
   const status=z?(!z.meetsAllocation?'不满足分配约束':x.expense===null?'待填写生活费':z.net===null?'税后未知':z.feasible?'可行':'未覆盖'):'—';
   const vals=z?[label,m(z.main),m(z.second),String(z.personal.workYears2),yen(z.monthlyPension),yen(z.monthlyGap),m(z.remaining),saving(z.requiredSaving),m(z.net),m(z.extraCost),m(z.surplus),status]:[label,...Array(11).fill('—')];
   for(const v of vals){const td=document.createElement('td');td.textContent=v;tr.append(td)}
   const td=document.createElement('td');if(z&&key){const b=document.createElement('button');b.type='button';b.textContent='应用';b.dataset.allocApply=key;b.onclick=()=>applyAllocation(key);td.append(b)}tr.append(td);body.append(tr);
  }
  row('当前实际结构',x.actual);
  for(const [label,key] of [['年金最高','bestPension'],['税后最高','bestNet'],['扣额外成本与必要储蓄后余额最高','bestCash'],['现金流可行的最高余额','bestFeasible'],['现金流可行的最低副收入','leastSecond']])row(label,x[key],key);
  const compare=$('alloc-frontier');compare.replaceChildren();
  const pts=x.frontier.length<=12?x.frontier:Array.from({length:12},(_,i)=>x.frontier[Math.round(i*(x.frontier.length-1)/11)]);
  for(const z of pts){const tr=document.createElement('tr');for(const v of [m(z.main),m(z.second),yen(z.monthlyPension),m(z.net),saving(z.requiredSaving),m(z.afterSaving)]){const td=document.createElement('td');td.textContent=v;tr.append(td)}compare.append(tr)}
  $('alloc-error').textContent=x.count?'':'当前收入及约束范围内没有分配候选';$('alloc-output').hidden=false;
 }catch(e){clearAllocation(e.message)}
}
function applyAllocation(key){
 try{
  const z=allocationResult?.[key];if(!z)throw Error('候选已失效，请重新计算');
  const d=read();Object.assign(d.personal,z.personal);
  state=validate(setDerived(d));incomeMode='total';
  // Keep the section 07 dependent assumption meaningful when applying a working-spouse candidate.
  if(z.second>0)$('save-dependent').value='no';
  fill();persist();
  $('alloc-applied').textContent='已应用主收入 '+money(z.main)+' / 副收入 '+money(z.second)+'；副收入厚生年金 '+z.personal.workYears2+' 年。总收入不变，第03–08区已更新。双职工额外支出仅在第09区分析，不覆盖第07区生活费。';
 }catch(e){$('alloc-applied').textContent='应用失败：'+e.message}
}
for(const id of allocationIds)$(id).addEventListener('input',renderSavings);


const efficiencyIds=['eff-raise','eff-second','eff-years','eff-deposit','eff-target'];
function clearEfficiency(message){$('eff-error').textContent=message;$('eff-output').hidden=true}
function renderEfficiency(baseOptions,netAt){
 try{
 const number=(id,optional=false)=>{const v=$(id).value;if(v===''){if(optional)return undefined;throw Error('请填写替代效率分析参数')}return Number(v)};
 const opts={...baseOptions,raise:number('eff-raise'),secondRaise:number('eff-second'),extension:number('eff-years'),deposit:number('eff-deposit'),assetReduction:number('eff-target'),dualExpense:number('alloc-extra'),secondMode:$('alloc-mode').value,minMain:number('alloc-main-min'),minSecond:number('alloc-second-min'),maxSecond:number('alloc-second-max',true),secondYears:number('alloc-years',true),secondPercent:number('alloc-ratio',true),secondCount:number('alloc-count',true),salaryCandidate:optimizerResult?.bestPension,allocationCandidate:allocationResult?.bestPension};
 const x=JPPROptimizer.substitutionAnalysis(state,SNAP,opts,netAt),a=x.actual,q=x.inverse;
 const m=v=>v===null?'—':money(v),yen=v=>v===null?'—':fmt(v*10000,0)+' 円',signed=(v,f)=>v===null?'—':(v>1e-8?'+':'')+f(v);
 $('eff-summary').textContent='当前家庭年收入 '+money(a.gross)+'；目标月年金 '+yen(x.target)+'；当前月缺口 '+yen(a.monthlyGap)+'；退休资产总需求 '+money(a.asset)+'，扣已有资产后 '+money(a.remaining)+'。所有方案独立与现状对比，不叠加、不反写输入。双职工额外费用沿用第09区；参保延长仅延长厚生年金，基础年金、储蓄积累期和退休覆盖期不变。';
 const status={reachable:'在固定薪酬结构下可达',already_met:'无须额外收入',exceeds_remaining:'目标超过当前待积累资产',unreachable:'固定薪酬结构下不可达'}[q.status];
 $('eff-inverse-status').textContent=status;
 $('eff-inverse-raise').textContent=q.raise===null?'—':money(q.raise);
 $('eff-inverse-gross').textContent=q.required?money(q.required.main):'—';
 $('eff-inverse-max').textContent=money(q.maxReduction);
 $('eff-inverse-saving').textContent=q.status==='exceeds_remaining'?'—':q.savingAlternative===null?'积累期为0':yen(q.savingAlternative/12);
 $('eff-inverse-note').textContent='目标是减少待积累退休资产 '+money(q.wanted)+'。右侧额外月储蓄是用现金预先筹足同等金额的替代路径，不减少年金原始缺口或资产总需求，且尚须核对现金流。'+(q.required?' 加薪方案税后扣必要储蓄及额外成本后的年余额 '+m(q.required.afterSaving)+'；'+(x.expense===null?'待填写生活费':q.required.net===null?'税后未知':q.required.feasible?'组合可行':'组合未覆盖')+'。':'');
 const body=$('eff-rows');body.replaceChildren();
 for(const z of x.rows){
  const tr=document.createElement('tr');tr.dataset.effKey=z.key;
  const values=[z.label,signed(z.grossDelta,m),signed(z.monthlyGain,yen),signed(z.assetReduction,m),signed(z.remainingReduction,m),m(z.addedAssets),signed(z.netDelta,m),signed(z.annualSavingReduction===null?null:z.annualSavingReduction/12,yen),signed(z.cashDelta,m),z.assetReductionPerAnnualGross===null?'—':fmt(z.assetReductionPerAnnualGross,3),z.monthlyPensionYenPerAnnualGross===null?'—':fmt(z.monthlyPensionYenPerAnnualGross,2),x.expense===null?'待填写生活费':z.net===null?'税后未知':z.feasible?'可行':'未覆盖'];
  for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}body.append(tr);
 }
 $('eff-error').textContent='';$('eff-output').hidden=false;
 }catch(e){clearEfficiency(e.message)}
}
for(const id of efficiencyIds)$(id).addEventListener('input',renderSavings);


const jointIds=['joint-min','joint-max','joint-step','joint-split-step','joint-ratio-step','joint-ratio2-min','joint-ratio2-max','joint-main-years','joint-second-years','joint-assets','joint-asset-step'];
let jointContext=null,jointResult=null,jointShown=[];
function invalidateJoint(message='参数已更新，请运行联合求解'){
 jointContext=null;jointResult=null;jointShown=[];$('joint-output').hidden=true;$('joint-error').textContent='';$('joint-status').textContent=message;$('joint-export').disabled=true;
}
function syncJointDefaults(){
 const h=refreshHsp();
 if(!jointContext)return;
 const r=calc(state,SNAP),floor=jointContext.opts.target==='historical'?r.inc:r.referenceGross;
 const low=Math.max(floor,h?.required??0);const entered=$('joint-min').value;const min=entered===''?low:Number(entered);
 $('joint-min').placeholder=fmt(low,4);$('joint-max').placeholder=fmt(Math.max(r.gross,min+300),4);
}
function runJoint(){
 try{
  if(!jointContext)throw Error('请先修正上方参数');
  const d=validate(read());
  // Do not run on stale invalid form input or silently apply uncommitted changes.
  if(Object.keys(FIELDS).some(g=>FIELDS[g].some(([k])=>d[g][k]!==state[g][k])))throw Error('上方输入尚未有效提交，请先修正');
  const number=(id,optional=false)=>{const v=$(id).value;if(v===''){if(optional)return undefined;throw Error('请填写联合优化参数')}return Number(v)};
  const opts={...jointContext.opts,minGross:number('joint-min',true),maxGross:number('joint-max',true),grossStep:number('joint-step'),splitStep:number('joint-split-step'),ratioStep:number('joint-ratio-step'),minSecondPercent:number('joint-ratio2-min'),maxSecondPercent:number('joint-ratio2-max'),mainExtension:number('joint-main-years'),secondExtension:number('joint-second-years'),assetBudget:number('joint-assets'),assetStep:number('joint-asset-step'),minMain:number('alloc-main-min'),minSecond:number('alloc-second-min'),maxSecond:number('alloc-second-max',true),secondMode:$('alloc-mode').value,secondYears:number('alloc-years',true),secondPercent:number('alloc-ratio',true),secondCount:number('alloc-count',true),dualExpense:number('alloc-extra'),minPercent:number('opt-min'),maxPercent:number('opt-max'),counts:$('opt-counts').value==='locked'?[state.personal.bonusCount]:[0,1,2,3]};
  opts.immigration=hspConfig();opts.immigrationData=JPPR_TAX_DATA;opts.stress=readStress();
  const x=JPPROptimizer.optimizeJoint(state,SNAP,opts,jointContext.netAt);jointResult=x;jointShown=[];
  const m=v=>v===null?'—':money(v),yen=v=>v===null?'—':fmt(v*10000,0)+' 円';
  const status={immigration_unmet:'移民积分/收入条件未满足',feasible:'现金流可行',conditional:'待填写生活费',tax_unknown:'税后未知',below_income_floor:'低于收入参考线',zero_saving_term:'零积累期且有缺口',cash_short:'现金流不足'};
  $('joint-status').textContent='搜索 '+x.count+' 个候选；前沿 '+x.frontier.length+' 个。'+(x.conditional?'未填写生活费：仅为有条件候选，不判定现金流可行。':'仅纳入已满足生活费与储蓄的候选。');
  renderStress(x);renderJointChart(x);
  $('joint-counts').textContent=Object.entries(x.countsByStatus).map(([k,v])=>(status[k]||k)+' '+v).join('；')||'无候选';
  const body=$('joint-rows');body.replaceChildren();
  function row(label,z,apply=false){
   const tr=document.createElement('tr');const values=z?[label,m(z.gross),m(z.main),m(z.second),fmt(z.ratio1,2)+'% / '+z.personal.bonusCount,fmt(z.ratio2,2)+'% / '+z.personal.bonusCount2,z.personal.workYears+' / '+z.personal.workYears2,m(z.addedAssets),yen(z.monthlyPension),yen(z.monthlyGap),m(z.remaining),z.saving===null?'—':yen(z.saving/12),m(z.net),m(z.afterSaving),m(z.surplus),z.immigration?z.immigration.points+' 分 / '+(z.immigration.meets?(z.immigration.route==='none'?'未约束':'满足'):'不满足'):'—',status[z.status],z.stress?(z.stress.passed+'通过 / '+z.stress.conditional+'条件 / '+z.stress.failed+'失败 / '+z.stress.unknown+'未知'):'—']:[label,...Array(17).fill('—')];
   for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}
   const td=document.createElement('td');if(z&&apply){const i=jointShown.push(z)-1,b=document.createElement('button');b.type='button';b.textContent='应用模拟';b.dataset.jointApply=String(i);b.onclick=()=>applyJoint(i);td.append(b);const fav=document.createElement('button');fav.type='button';fav.textContent='收藏';fav.dataset.jointFavorite=String(i);fav.onclick=()=>favoriteJoint(i,label);td.append(fav)}tr.append(td);body.append(tr);
  }
  row('当前实际结构（对照）',x.actual);
  for(const [label,key] of [['最低家庭年收入','lowestIncome'],['最低副收入','leastSecond'],['最少额外资产','leastAssets'],['最低必要储蓄','leastSaving'],['最高扣储蓄后现金','highestCash'],['前沿内最高年金','highestPension'],['最短主参保','leastMainYears'],['最短副参保','leastSecondYears']])row(label,x.best[key],true);
  if(x.bestUnknown)row('税后未知示例（不纳入前沿）',x.bestUnknown);
  if(x.bestImmigrationUnmet)row('移民约束未满足示例（不纳入前沿）',x.bestImmigrationUnmet);
  if(x.bestPensionAny)row('全候选最高年金（不保证可行）',x.bestPensionAny);
  const sampled=(items,n)=>items.length<=n?items:Array.from({length:n},(_,i)=>items[Math.round(i*(items.length-1)/(n-1))]);
  for(const [i,z] of sampled(x.frontier,20).entries())row('正常前沿 '+(i+1),z,true);
  for(const [i,z] of sampled(x.riskFrontier,8).entries())row('风险承受前沿 '+(i+1),z,true);
  for(const [i,z] of sampled(x.robustFrontier,12).entries())row('稳健前沿 '+(i+1),z,true);
  $('joint-error').textContent='';$('joint-output').hidden=false;$('joint-export').disabled=false;
 }catch(e){jointResult=null;jointShown=[];$('joint-output').hidden=true;$('joint-export').disabled=true;$('joint-error').textContent=e.message}
}
function applyJoint(i){
 try{
  const z=jointShown[i];if(!jointResult||!z)throw Error('候选已失效，请重新求解');
  if(z.addedAssets>0&&!confirm('将额外 '+money(z.addedAssets)+' 作为模拟中已可用资产，确认应用？这不是未来储蓄。'))return;
  const d=validate(read());if(Object.keys(FIELDS).some(g=>FIELDS[g].some(([k])=>d[g][k]!==state[g][k])))throw Error('上方输入尚未有效提交，请先修正');Object.assign(d.personal,z.personal);d.scenario.assets=z.assets;
  state=validate(setDerived(d));incomeMode='total';if(z.second>0)$('save-dependent').value='no';
  $('joint-assets').value=String(Math.max(0,Number($('joint-assets').value)-z.addedAssets));
  fill();persist();$('joint-status').textContent='已应用联合候选：家庭收入 '+money(z.gross)+'，已有可用资产 '+money(z.assets)+'。双职工额外费用仍为分析参数，重新求解可查看新前沿。';
 }catch(e){$('joint-error').textContent=e.message}
}
for(const id of jointIds)$(id).addEventListener('input',()=>{const c=jointContext;invalidateJoint('联合约束已修改，请运行求解');jointContext=c;syncJointDefaults()});

const hspIds=['hsp-route','hsp-age','hsp-education','hsp-experience','hsp-qualifications','hsp-japanese','hsp-research','hsp-other','hsp-policy','hsp-shift'];
function hspConfig(){
 const n=id=>{const v=$(id).value;if(v==='')throw Error('请填写 HSP 人才画像');return Number(v)};
 return {route:$('hsp-route').value,profile:{age:n('hsp-age'),education:$('hsp-education').value,experience:n('hsp-experience'),qualifications:n('hsp-qualifications'),japanese:$('hsp-japanese').value,research:$('hsp-research').value==='yes',otherPoints:n('hsp-other')},policy:{mode:$('hsp-policy').value,salaryShift:n('hsp-shift')}};
}
function fillHsp(profile,policy){
 for(const [id,v] of Object.entries({'hsp-age':profile.age,'hsp-education':profile.education,'hsp-experience':profile.experience,'hsp-qualifications':profile.qualifications,'hsp-japanese':profile.japanese,'hsp-research':profile.research?'yes':'no','hsp-other':profile.otherPoints,'hsp-policy':policy.mode,'hsp-shift':policy.salaryShift}))$(id).value=String(v);
}
function refreshHsp(){
 try{
  const c=JPPROptimizer.immigrationConstraint(SNAP,hspConfig(),JPPR_TAX_DATA),x=c.evaluate(state.personal.salary+state.personal.bonus),m=v=>v===null?'不可达':money(v);
  $('hsp-current').textContent=x.points+' 分；主年薪 '+money(x.mainGross)+'；'+(c.route==='none'?'未启用移民约束':x.meets?'满足所选积分/收入条件':'未满足所选条件');
  $('hsp-required').textContent=c.route==='none'?'未启用':m(c.required);
  $('hsp-breakdown').textContent=Object.entries(x.breakdown).map(([k,v])=>({education:'学历',experience:'工龄',age:'年龄',qualifications:'资格',japanese:'日语',research:'研究成果',other:'其他',salary:'收入'}[k]||k)+' '+v).join('；')+'。HSP70 '+m(c.h70)+'；HSP80 '+m(c.h80)+'；J-Skip '+m(c.jskip)+'。数据 '+c.asOf+'；最低收入 '+money(x.floor)+'。';
  $('hsp-shift').disabled=c.policy.mode!=='hypothetical_shift';$('hsp-error').textContent='';return c;
 }catch(e){$('hsp-error').textContent=e.message;$('hsp-current').textContent='—';$('hsp-required').textContent='—';$('hsp-breakdown').textContent='';return null}
}
function onHspChange(){
 const ctx=jointContext;invalidateJoint('移民约束已修改，请运行求解');jointContext=ctx;syncJointDefaults();
}
for(const id of hspIds)$(id).addEventListener('input',onHspChange);
$('hsp-import').onclick=()=>{
 try{
  const raw=localStorage.getItem(JPPRWorkspace.KEY);if(!raw)throw Error('尚未保存联合测算情景');
  const d=JPPRWorkspace.get(JSON.parse(raw),'decision',SNAP.snapshotId);
  JPPROptimizer.immigrationConstraint(SNAP,{route:'none',profile:d.profile,policy:d.policy},JPPR_TAX_DATA);
  fillHsp(d.profile,d.policy);onHspChange();$('hsp-import-note').textContent='已复制人才画像与政策情景，未改变收入、家庭参数或所选路径。';
 }catch(e){$('hsp-import-note').textContent='复制失败：'+e.message}
};


const stressKeys=['income','spouse','interruption','expense','retirement','policy'],stressNumbers={'stress-loss':20,'stress-interrupt':3,'stress-expense-rise':20,'stress-retire':10,'stress-shift':100};
const stressLabels={income:'主收入下降',spouse:'副收入停止',interruption:'参保缩短',expense:'生活成本上涨',retirement:'退休覆盖期延长',policy:'HSP收入档上移',combined:'多重压力叠加'};
function readStress(){
 const n=id=>{const v=$(id).value;if(v==='')throw Error('请填写压力测试参数');return Number(v)};
 return {enabled:stressKeys.filter(k=>$('stress-'+k).checked),combined:$('stress-combined').checked,incomeLoss:n('stress-loss'),interruption:n('stress-interrupt'),expenseRise:n('stress-expense-rise'),retirementExtra:n('stress-retire'),policyShift:n('stress-shift')};
}
function renderStress(x){
 const q=x.riskCounts,enabled=x.stress.scenarios.length;
 $('stress-result').hidden=!enabled;
 $('stress-summary').textContent=enabled?'正常可行/条件候选中，测试 '+q.evaluated+' 个；全部压力满足 '+q.all+' 个，部分满足 '+q.partial+' 个，无已满足压力 '+q.none+' 个；其中存在未知 '+q.unknown+' 个。正常 / 风险承受 / 稳健前沿：'+x.frontier.length+' / '+x.riskFrontier.length+' / '+x.robustFrontier.length+'。'+(x.conditional?' 未填生活费，所有“满足”仍为条件性。':''):'未启用压力测试';
 const body=$('stress-rows');body.replaceChildren();
 const moneyOr=v=>v===null?'—':money(v),yen=v=>fmt(v*10000,0)+' 円';
 const names={pass:'通过',conditional:'待生活费',fail:'失败',unknown:'未知'},reasons={immigration_unmet:'移民约束',below_income_floor:'收入参考线',zero_saving_term:'积累期为0',cash_short:'现金流不足'};
 for(const [label,z] of [['当前情景',x.actual],['正常最低收入',x.best.lowestIncome],['稳健最低收入',x.robustFrontier[0]]]){
  if(!z?.stress)continue;
  for(const r of z.stress.results){const tr=document.createElement('tr');for(const v of [label,stressLabels[r.id],money(r.gross),yen(r.monthlyPension),money(r.remaining),moneyOr(r.surplus),r.immigration?r.immigration.points+' 分 / '+(r.routeMet?'满足':'不满足'):'—',names[r.status]+(r.failures.length?'：'+r.failures.map(k=>reasons[k]).join('、'):'')]){const td=document.createElement('td');td.textContent=v;tr.append(td)}body.append(tr)}
 }
 $('stress-lowest').textContent=x.robustFrontier.length?money(x.robustFrontier[0].gross):'当前范围无全部满足候选';
 $('stress-worst-saving').textContent=x.robustFrontier.length?yen(x.robustFrontier[0].stress.worstSaving/12):'—';
 $('stress-worst-cash').textContent=x.robustFrontier.length?moneyOr(x.robustFrontier[0].stress.worstSurplus):'—';
}
for(const id of [...stressKeys.map(k=>'stress-'+k),'stress-combined',...Object.keys(stressNumbers)])$(id).addEventListener('input',()=>{const ctx=jointContext;invalidateJoint('压力条件已修改，请重新求解');jointContext=ctx;syncJointDefaults()});
function resetStress(){for(const k of [...stressKeys,'combined'])$('stress-'+k).checked=false;for(const [id,v] of Object.entries(stressNumbers))$(id).value=v}


const SHARED_KEY='jppr-savings-settings-v1',OPT_KEY='jppr-optimizer-settings-v1',FAV_KEY='jppr-optimizer-favorites-v1';
let favorites=[];
const optimizerSettingsIds=[...optimizerIds,...allocationIds,...efficiencyIds,...jointIds,...hspIds,...stressKeys.map(k=>'stress-'+k),'stress-combined',...Object.keys(stressNumbers)];
function getControls(ids){return Object.fromEntries(ids.map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value]))}
function validateControls(values,ids){
 if(!values||typeof values!=='object'||Array.isArray(values))throw Error('设置格式无效');
 const out={};
 for(const [id,v] of Object.entries(values)){
  if(!ids.includes(id))throw Error('未知设置字段 '+id);
  const e=$(id);
  if(e.type==='checkbox'){if(typeof v!=='boolean')throw Error('复选框格式无效');}
  else {if(typeof v!=='string'||v.length>100)throw Error('设置值格式无效');if(e.tagName==='SELECT'&&![...e.options].some(o=>o.value===v))throw Error('设置选项无效');if(e.type==='number'&&v!==''&&(!Number.isFinite(Number(v))||e.min!==''&&Number(v)<Number(e.min)||e.max!==''&&Number(v)>Number(e.max)))throw Error('数值设置超出范围');}
  out[id]=v;
 }return out;
}
function setControls(values){for(const [id,v] of Object.entries(values)){const e=$(id);if(e.type==='checkbox')e.checked=v;else e.value=v}}
function persistPlannerSettings(){try{localStorage.setItem(SHARED_KEY,JSON.stringify(getControls(savingsIds)));if(IS_OPT){localStorage.setItem(OPT_KEY,JSON.stringify(getControls(optimizerSettingsIds)));localStorage.setItem(FAV_KEY,JSON.stringify(favorites))}return true}catch{return false}}
function loadPlannerSettings(){try{const raw=localStorage.getItem(SHARED_KEY);if(raw)setControls(validateControls(JSON.parse(raw),savingsIds))}catch{}
 if(IS_OPT){try{const raw=localStorage.getItem(OPT_KEY);if(raw)setControls(validateControls(JSON.parse(raw),optimizerSettingsIds))}catch{}try{const raw=localStorage.getItem(FAV_KEY);if(raw)favorites=validateFavorites(JSON.parse(raw))}catch{}}}
document.addEventListener('input',e=>{if(savingsIds.includes(e.target.id)||IS_OPT&&optimizerSettingsIds.includes(e.target.id))persistPlannerSettings()});


function validateFavorites(items){
 if(!Array.isArray(items)||items.length>12)throw Error('收藏数量超限');
 return items.map(x=>{
  if(!x||typeof x.name!=='string'||x.name.length>100||x.snapshot!==SNAP.snapshotId||!['auto','manual'].includes(x.targetMode)||!x.metrics||typeof x.metrics!=='object')throw Error('收藏格式或快照不匹配');
  const scenario=loadParameters({schemaVersion:2,parameters:x.scenario},SNAP),settings=validateControls(x.settings,[...savingsIds,...optimizerSettingsIds]),metrics=x.metrics;
  for(const k of ['gross','main','second','pension','remaining','assets','years1','years2'])if(typeof metrics[k]!=='number'||!Number.isFinite(metrics[k])||metrics[k]<0)throw Error('收藏指标无效');
  for(const k of ['saving','surplus'])if(metrics[k]!==null&&(typeof metrics[k]!=='number'||!Number.isFinite(metrics[k])))throw Error('收藏现金指标无效');
  if(typeof metrics.risk!=='string'||metrics.risk.length>200||typeof metrics.context!=='string'||metrics.context.length>500)throw Error('收藏说明无效');
  return {name:x.name,snapshot:x.snapshot,targetMode:x.targetMode,scenario,settings,metrics:{...metrics}};
 });
}
function captureOptimizerWorkspace(){
 if(!IS_OPT)throw Error('请在优化工作台保存');
 return {scenario:clone(validate(read())),targetMode,settings:getControls([...savingsIds,...optimizerSettingsIds]),favorites:clone(favorites)};
}
function applyOptimizerWorkspace(x){
 const scenario=loadParameters({schemaVersion:2,parameters:x.scenario},SNAP),settings=validateControls(x.settings,[...savingsIds,...optimizerSettingsIds]),next=validateFavorites(x.favorites);
 if(!['auto','manual'].includes(x.targetMode))throw Error('目标模式无效');
 targetMode=x.targetMode;state=validate(setDerived(scenario));spouseDraft=null;incomeMode='total';setControls(settings);favorites=next;fill();persist();renderFavorites();
}
function favoriteJoint(i,label){
 try{
  const z=jointShown[i];if(!jointResult||!z)throw Error('候选已失效，请重新求解');
  if(favorites.length>=12)throw Error('最多收藏12个方案，请先删除不需要的方案');
  const scenario=clone(state);Object.assign(scenario.personal,z.personal);scenario.scenario.assets=z.assets;validate(scenario);
  const settings=getControls([...savingsIds,...optimizerSettingsIds]);settings['joint-assets']=String(Math.max(0,Number(settings['joint-assets'])-z.addedAssets));if(z.second>0)settings['save-dependent']='no';
  const q=z.stress,metrics={gross:z.gross,main:z.main,second:z.second,pension:z.monthlyPension,remaining:z.remaining,assets:z.assets,years1:z.personal.workYears,years2:z.personal.workYears2,saving:z.saving,surplus:z.surplus,risk:q?q.passed+'通过 / '+q.conditional+'条件 / '+q.failed+'失败 / '+q.unknown+'未知':'未测试',context:jointResult.target.toFixed(4)+'万月目标；'+jointResult.savingYears+'年储蓄；'+(jointResult.expense===null?'生活费未填':jointResult.expense+'万/月')+'；'+settings['save-taxmode']+'税后；'+settings['hsp-route']+' / '+settings['hsp-policy']+'；'+z.status};
  favorites=validateFavorites([...favorites,{name:label+' · '+fmt(z.gross)+'万',snapshot:SNAP.snapshotId,targetMode,scenario,settings,metrics}]);const saved=persistPlannerSettings();renderFavorites();$('favorite-message').textContent=saved?'已收藏；原计算指标保留。':'已收藏到本页内存，请导出或保存工作区。';
 }catch(e){$('favorite-message').textContent=e.message}
}
function renderFavorites(){
 if(!IS_OPT)return;
 const b=$('favorite-rows');b.replaceChildren();
 const m=v=>v===null?'—':money(v),yen=v=>v===null?'—':fmt(v*10000,0)+' 円';
 for(const [i,x] of favorites.entries()){
  const z=x.metrics,tr=document.createElement('tr');
  for(const v of [x.name,m(z.gross),m(z.main)+' / '+m(z.second),z.years1+' / '+z.years2,m(z.assets),yen(z.pension),m(z.remaining),yen(z.saving===null?null:z.saving/12),m(z.surplus),z.risk,z.context]){const td=document.createElement('td');td.textContent=v;tr.append(td)}
  const td=document.createElement('td');td.className='favorite-actions';
  for(const [label,action] of [['恢复模拟',()=>{if(!confirm('恢复该收藏的家庭情景与全部优化设置？不会覆盖其他收藏。'))return;try{applyOptimizerWorkspace({...x,favorites});$('favorite-message').textContent='已恢复收藏情景，请重新求解以验证。'}catch(e){$('favorite-message').textContent=e.message}}],['删除',()=>{favorites.splice(i,1);persistPlannerSettings();renderFavorites()}]]){const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=action;td.append(button)}tr.append(td);b.append(tr);
 }
 if(!favorites.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=12;td.textContent='尚无收藏';tr.append(td);b.append(tr)}
 $('favorite-export').disabled=!favorites.length;
}
$('favorite-export').onclick=()=>{if(!favorites.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify({schemaVersion:1,snapshot:SNAP.snapshotId,favorites},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='jppr-favorites.local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
function renderJointChart(x){
 const host=$('joint-chart');host.replaceChildren();
 const groups=[{rows:x.frontier,color:'#b62d6e',shape:'circle'},{rows:x.riskFrontier,color:'#b78235',shape:'square'},{rows:x.robustFrontier,color:'#389e88',shape:'triangle'}],points=groups.flatMap(g=>g.rows.map(z=>({x:z.gross,y:g.shape==='triangle'?Math.max(z.remaining,...z.stress.results.map(r=>r.remaining)):z.remaining,color:g.color,shape:g.shape})));
 if(!points.length){host.textContent='无可绘制的前沿候选';return}
 const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 720 290');svg.setAttribute('role','img');svg.setAttribute('aria-label','家庭收入与退休待积累资产前沿投影');
 const node=(tag,attrs,text)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n};
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(minX+1,...xs),maxY=Math.max(1,...ys),X=v=>72+(v-minX)/(maxX-minX)*620,Y=v=>242-v/maxY*210;
 for(let i=0;i<=4;i++){const y=maxY*i/4;svg.append(node('line',{x1:72,x2:692,y1:Y(y),y2:Y(y),class:'axis',opacity:.25}),node('text',{x:64,y:Y(y)+4,'text-anchor':'end'},fmt(y,0)));const g=minX+(maxX-minX)*i/4;svg.append(node('text',{x:X(g),y:263,'text-anchor':'middle'},fmt(g,0)))}
 svg.append(node('text',{x:72,y:16},'待积累资产（万）'),node('text',{x:380,y:284,'text-anchor':'middle'},'家庭税前年薪（万）'));
 for(const g of groups){const a=points.filter(p=>p.shape===g.shape),q=a.length<=300?a:Array.from({length:300},(_,i)=>a[Math.round(i*(a.length-1)/299)]);for(const p of q){const xx=X(p.x),yy=Y(p.y),n=p.shape==='circle'?node('circle',{cx:xx,cy:yy,r:4,fill:p.color}):p.shape==='square'?node('rect',{x:xx-3,y:yy-3,width:6,height:6,fill:p.color}):node('path',{d:'M'+xx+' '+(yy-5)+' L'+(xx-5)+' '+(yy+4)+' L'+(xx+5)+' '+(yy+4)+' Z',fill:p.color});n.append(node('title',{},fmt(p.x)+'万收入 / '+fmt(p.y)+'万资产'));svg.append(n)}}
 host.append(svg);
}

$('joint-run').onclick=runJoint;
$('joint-export').onclick=()=>{if(!jointResult)return;const blob=new Blob([JSON.stringify({schemaVersion:1,snapshot:SNAP.snapshotId,parameters:state,settings:getControls([...savingsIds,...optimizerSettingsIds]),result:jointResult},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='jppr-joint-frontier.local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};

for(const id of savingsIds)$(id).addEventListener('input',renderSavings);

$('target-mode').onchange=()=>{const old=targetMode;try{targetMode=$('target-mode').value;state=validate(setDerived(clone(state)));fill();persist()}catch(e){targetMode=old;$('target-mode').value=old;$('error').textContent=e.message}};$('reset').onclick=()=>{targetMode='auto';spouseDraft=null;incomeMode='total';for(const id of ['reach-years','reach-ratio','reach-count'])$(id).value='';$('reach-target').value='historical';$('opt-min').value='0';$('opt-max').value='60';$('opt-counts').value='locked';$('opt-applied').textContent='';$('alloc-applied').textContent='';$('hsp-route').value='none';const hd=JPPRDecision.defaults(SNAP);fillHsp(hd.profile,hd.policy);$('hsp-import-note').textContent='';resetStress();for(const [id,v] of Object.entries({'joint-min':'','joint-max':'','joint-step':'50','joint-split-step':'100','joint-ratio-step':'20','joint-ratio2-min':'0','joint-ratio2-max':'60','joint-main-years':'0','joint-second-years':'0','joint-assets':'0','joint-asset-step':'100'}))$(id).value=v;for(const [id,v] of Object.entries({'eff-raise':'100','eff-second':'100','eff-years':'1','eff-deposit':'100','eff-target':'100'}))$(id).value=v;for(const [id,v] of Object.entries({'alloc-mode':'free','alloc-main-min':'0','alloc-second-min':'0','alloc-second-max':'','alloc-years':'','alloc-ratio':'','alloc-count':'','alloc-extra':'0'}))$(id).value=v;for(const [id,v] of Object.entries({'save-target':'historical','save-years':'30','save-expense':'','save-taxmode':'tax','save-netratio':'75','save-mainage':'34','save-spouseage':'30','save-dependent':'yes'}))$(id).value=v;state=validate(setDerived(clone(DEFAULT)));fill();persist();persistPlannerSettings()};$('save').onclick=()=>{let payload=exportScenario(state,SNAP);let blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});let url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download='jp-pr-planner-scenario.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};$('load').onclick=()=>$('file').click();$('file').onchange=async()=>{try{let f=$('file').files[0];if(!f)return;if(f.size>1e6)throw Error('文件过大');let data=JSON.parse(await f.text());state=loadParameters(data,SNAP);targetMode='manual';spouseDraft=null;fill();persist()}catch(e){$('error').textContent='导入失败：'+e.message}finally{$('file').value=''}};loadPlannerSettings();state=validate(setDerived(state));fill();renderFavorites();
