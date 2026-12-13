'use strict';
const $=id=>document.getElementById(id),R=JPPRResearch,fmt=x=>Number(x).toLocaleString('zh-CN',{maximumFractionDigits:2}),names={h1:'1人',h2:'2人',h3:'3人',h4:'4人',h5:'5人',h6:'6人以上',couple_only:'仅夫妻',couple_unmarried_children:'夫妻与未婚子女',single_parent_unmarried_children:'单亲与未婚子女',three_generations:'三代同堂',other_structure:'其他结构',nuclear_family:'核心家庭',all_households:'全部家庭'};
const defs=[['age','当前年龄',34],['retirementAge','退休年龄',65],['retirementYears','退休资金年数',30],['annualGap','退休年金年度缺口',20],['annualSavings','退休前每年新增储蓄',10],['currentAssets','当前资产',0],['realRate','实际收益率 %（情景）',0]];
for(const [id,label,v] of defs){const l=document.createElement('label'),i=document.createElement('input');l.textContent=label;i.id=id;i.type='number';i.step='any';i.value=v;l.append(i);$('assetFields').append(l)}
for(const r of POLICY.rules){const li=document.createElement('li');li.textContent='No.'+r.item+' / '+r.status+' — '+r.summary;$('rules').append(li)}
const n=k=>$(k).value===''?NaN:Number($(k).value);
function render(){try{const x=R.income(DATA,POLICY,{anchor:n('anchor'),k:n('k')}),q=Object.fromEntries(defs.map(([id])=>[id,n(id)]));q.realRate/=100;const y=R.assets(q);$('err').textContent='';$('mult').textContent='历史倍率 '+fmt(x.multiplier)+'；入管金额：未公布';$('income').replaceChildren();for(const r of x.rows){const tr=document.createElement('tr');for(const v of [names[r.key],fmt(r.mean),fmt(r.standardError),fmt(r.planning),r.planningRange.map(fmt).join('–')]){const td=document.createElement('td');td.textContent=v;tr.append(td)}$('income').append(tr)}$('assetResult').textContent='退休时所需资本 '+fmt(y.retirementCapital)+' 万；当前所需资本 '+fmt(y.requiredNow)+' 万；扣除现有资产后缺口 '+fmt(y.gapNow)+' 万（非官方金额）'}catch(e){$('income').replaceChildren();$('mult').textContent='';$('assetResult').textContent='';$('err').textContent=e.message}}
for(const i of document.querySelectorAll('input'))i.oninput=render;render();

const C=JPPRCalibration,modelNames={raw_household_mean:'原始家庭均值',historical_scaled:'历史倍率',salary_average_anchor_487_hypothesis:'487万工资均值假设（文章转述）',couple_structure_scaled:'仅夫妻结构倍率'};
function renderCases(){
 $('caseModels').replaceChildren();$('caseSummary').textContent='';$('caseBounds').textContent='';
 try{
 const r=C.evaluate(CASES,DATA,{household:Number($('caseHousehold').value),route:$('caseRoute').value,approxMargin:n('caseMargin'),anchor:n('anchor')});
 $('caseSummary').textContent='匹配 '+r.matched+' 件；严格样本 '+r.strictCount+'；探索样本 '+r.exploratoryCount+'；发布者 '+r.publishers+'；已报道最高拒绝金额 '+(r.reportedHighestRefusal??'未知')+' 万；官方门槛：未知。';
 if(r.conditionalAnchorBands){const b=r.conditionalAnchorBands;$('caseBounds').textContent='假设单变量门槛且约数范围可比：历史锚点可能范围下端 '+fmt(b.possible.lowerInclusive)+' 万，稳健范围下端 '+fmt(b.robust.lowerInclusive)+' 万；'+(b.possible.upperExclusive===null?'无许可端点形成上界':'可能范围上端（不含） '+fmt(b.possible.upperExclusive)+' 万')+'。不是已识别的行政参数。'}
 for(const m of r.models){const tr=document.createElement('tr');for(const v of [modelNames[m.id],fmt(m.threshold),m.counts.consistent,m.counts.tension,m.counts.ambiguous]){const td=document.createElement('td');td.textContent=String(v);tr.append(td)}$('caseModels').append(tr)}
 }catch(e){$('caseSummary').textContent=e.message}
}
for(const src of CASES.sources){const p=document.createElement('p'),a=document.createElement('a');a.href=src.url;a.textContent=src.publisher+' · '+src.published;p.append(a,document.createTextNode(' — '+src.note));$('caseSources').append(p)}
for(const k of ['anchor','caseHousehold','caseRoute','caseMargin'])$(k).addEventListener('input',renderCases);renderCases();

const F=JPPRFeasible,feasibleDefs=[['fHousehold','家庭人数',2],['fAge','年龄',34],['fIncome','家庭年收入',900],['fPension','预计家庭月年金',20],['fAssets','持续持有金融资产',500],['fPensionTarget','假设月年金目标',23.7279],['fYears','假设缺口覆盖年数',30],['fFloor','最低年龄权重（0–1）',.25],['fSaving','每年新增储蓄',10]];
for(const [id,label,value] of feasibleDefs){const l=document.createElement('label'),i=document.createElement('input');l.textContent=label;i.id=id;i.type='number';i.step='any';i.value=value;l.append(i);$('feasibleFields').append(l)}
const fl=document.createElement('label'),fs=document.createElement('select');fl.textContent='所得口径';fs.id='fStructure';for(const [v,t] of [['headcount','按人数'],['couple_only','仅夫妻']]){const op=document.createElement('option');op.value=v;op.textContent=t;fs.append(op)}fs.value='couple_only';fl.append(fs);$('feasibleFields').append(fl);
const fnames={fixed_capital:'固定缺口资本',age_scaled:'年龄权重资本',future_savings:'未来储蓄抵减'};
function renderFeasible(){ $('feasibleRows').replaceChildren();$('feasibleSummary').textContent='';try{const q=F.scenario(DATA,FEASIBLE,{household:n('fHousehold'),structure:fs.value,age:n('fAge'),income:n('fIncome'),pension:n('fPension'),assets:n('fAssets'),parameters:{anchor:n('anchor'),pensionMonthly:n('fPensionTarget'),years:n('fYears'),ageFloor:n('fFloor'),annualSavings:n('fSaving')}});$('feasibleSummary').textContent='家庭收入规划线 '+fmt(q.incomeTarget)+' 万；收入余量 '+fmt(q.incomeMargin)+' 万；官方金额未知。';for(const m of q.models){const tr=document.createElement('tr');for(const v of [fnames[m.id],fmt(m.required),fmt(m.assetMargin),m.incomeGate?'满足':'不足',m.feasible?'满足假设':'不满足假设']){const td=document.createElement('td');td.textContent=v;tr.append(td)}$('feasibleRows').append(tr)}}catch(e){$('feasibleSummary').textContent=e.message}}
for(const k of ['anchor',...feasibleDefs.map(x=>x[0]),'fStructure'])$(k).addEventListener('input',renderFeasible);
const fg=F.grid(DATA,FEASIBLE,CASES,MULTI);$('feasibleGrid').textContent='参数网格 '+fg.candidates.length+' 组；完整新规可比案例 '+fg.caseCount+'；未约束 '+fg.counts.unconstrained+'；未拟合行政参数。';renderFeasible();

const DS=JPPRDesign;
function renderDesign(){const rows=$('designRows');rows.replaceChildren();try{const r=DS.plan(DATA,FEASIBLE,CASES,MULTI,DESIGN,{weighting:$('designWeight').value});$('designSummary').textContent='已比较 '+r.evaluated+' 个假设性画像；按稳健信息量排序；不是实际案例。';for(const z of r.ranked){const q=z.scenario,tr=document.createElement('tr');for(const v of [q.household+'/'+(q.structure==='couple_only'?'夫妻':'人数'),q.age,fmt(q.income),fmt(q.pension),fmt(q.assets),z.entropyLowerBits.toFixed(4),[z.counts.yes,z.counts.no,z.counts.unknown].join('/')]){const td=document.createElement('td');td.textContent=String(v);tr.append(td)}rows.append(tr)}}catch(e){$('designSummary').textContent=e.message}}
$('designWeight').onchange=renderDesign;const tasks=DS.scalarTargets(CASES,DATA);$('designTasks').textContent='当前优先：'+tasks.tasks.filter(x=>x.priority==='current').map(x=>x.need).join('；')+'。完整新规生效后：'+tasks.tasks[2].need;renderDesign();
