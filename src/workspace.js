/* Local workspace format and explicit cross-module mappings. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.JPPRWorkspace=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES=['pension','decision','timeline','optimizer'],KEY='jppr-workspace-v1',copy=x=>JSON.parse(JSON.stringify(x)),check=(v,m)=>{if(!v)throw Error(m)};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
function safe(x,depth=0){check(depth<=16,'数据嵌套过深');if(x===null||typeof x==='boolean')return;if(typeof x==='number'){check(Number.isFinite(x),'无效数值');return}if(typeof x==='string'){check(x.length<=10000,'字符串过长');return}if(Array.isArray(x)){check(x.length<=1000,'数组过长');for(const v of x)safe(v,depth+1);return}check(obj(x),'无效对象');for(const [k,v] of Object.entries(x)){check(!['__proto__','prototype','constructor'].includes(k),'非法字段');safe(v,depth+1)}}
const empty=()=>({schemaVersion:1,slots:{}});
function validate(w){check(obj(w)&&w.schemaVersion===1&&obj(w.slots)&&Object.keys(w).every(k=>['schemaVersion','slots'].includes(k)),'不支持的工作区格式');safe(w);for(const [k,v] of Object.entries(w.slots)){check(TYPES.includes(k)&&obj(v)&&Object.keys(v).every(x=>['snapshotId','savedAt','payload'].includes(x))&&typeof v.snapshotId==='string'&&v.snapshotId.length>0&&typeof v.savedAt==='string'&&Number.isFinite(Date.parse(v.savedAt))&&obj(v.payload),'无效工作区情景: '+k)}check(JSON.stringify(w).length<=1000000,'工作区过大');return w}
function put(w,type,payload,snapshotId,now=new Date().toISOString()){validate(w);check(TYPES.includes(type),'未知模块');const n=copy(w);n.slots[type]={snapshotId,savedAt:now,payload:copy(payload)};return validate(n)}
function get(w,type,snapshotId){validate(w);const v=w.slots[type];check(v,'尚未保存 '+type+' 情景');check(v.snapshotId===snapshotId,'快照版本不同，请先核对数据版本');return copy(v.payload)}
function transfer(from,to,src,target){
 const out=copy(target);let notes=[];
 if(from==='pension'&&to==='decision'){
  const a=src.personal,s=src.scenario;
  check([1,2].includes(s.household)&&a.adultCount===s.household,'联合模型仅支持一至两人且参保人数一致');
  Object.assign(out.income,{salary:a.salary,bonus:a.bonus,bonusCount:a.bonusCount,spouseSalary:a.salary2,spouseBonus:a.bonus2,spouseBonusCount:a.bonusCount2});
  if(s.household===1||a.salary2+a.bonus2>0)out.income.dependentSpouse=false;
  Object.assign(out.pension,{household:s.household,workYears:a.workYears,baseYears:a.baseYears,spouseWorkYears:a.workYears2,spouseBaseYears:a.baseYears2,assetYears:s.assetYears,assets:s.assets,applicationDate:s.applicationDate,mainStart:a.startMonth,spouseStart:a.startMonth2});
  notes=['不复制申请年龄、政策参数、统计值、参照奖金结构及封顶模式；扶养资格仍由用户确认。'];
 }else if(from==='decision'&&to==='pension'){
  const i=src.income,r=src.pension;
  Object.assign(out.scenario,{household:r.household,baseCount:r.household,assetYears:r.assetYears,assets:r.assets,applicationDate:r.applicationDate});
  Object.assign(out.personal,{adultCount:r.household,salary:i.salary,bonus:i.bonus,bonusCount:i.bonusCount,salary2:i.spouseSalary,bonus2:i.spouseBonus,bonusCount2:i.spouseBonusCount,workYears:r.workYears,baseYears:r.baseYears,workYears2:r.spouseWorkYears,baseYears2:r.spouseBaseYears});
  if(r.mainStart)out.personal.startMonth=r.mainStart;if(r.spouseStart)out.personal.startMonth2=r.spouseStart;
  notes=['不复制当前年龄为申请年龄；历史年金模型无法表示等级计算模式，保留目标页政策和计算模式。'];
 }else if(from==='decision'&&to==='timeline'){
  const p=src.profile,i=src.income,r=src.pension,g=i.salary+i.bonus,sg=i.spouseSalary+i.spouseBonus;
  check(g>0,'时间轴需正数起始年薪');
  for(const k of ['education','experience','qualifications','japanese','research','otherPoints'])out[k]=p[k];
  Object.assign(out,{entryGross:g,bonusPercent:i.bonus/g*100,bonusCount:i.bonusCount,household:r.household,spouseGross:sg,spouseBonusPercent:sg?i.spouseBonus/sg*100:0,spouseBonusCount:i.spouseBonusCount,dependentSpouse:i.dependentSpouse,assets:r.assets,assetYears:r.assetYears,monthlyNetTarget:i.monthlyNetTarget,policy:copy(src.policy)});
  if(r.household===1)Object.assign(out,{initialSpouseBaseMonths:0,initialSpouseStandardYen:0,spouseBaseCoverage:false});
  notes=['保留出生月、赴日日期、里程碑和增长假设；工龄作为时间轴基准月输入。预测参保年数不等于已累计权益，未复制。请核对出生月与工龄基准。'];
 }else throw Error('未支持的参数传递方向');
 return {payload:out,notes};
}
return {TYPES,KEY,empty,validate,put,get,transfer};
});
