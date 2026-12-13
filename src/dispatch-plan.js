'use strict';
const check=(v,m)=>{if(!v)throw Error(m)};
function plan(receipt,batch,day,{budget=4}={}){
 check(typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day&&Number.isInteger(budget)&&budget>=1&&budget<=8,'Invalid dispatch parameters');
 const tasks=receipt.body.tasks,full=day>='2027-04-01',items=[];
 for(const t of tasks.tasks){const eligible=t.priority==='current'||full&&t.priority==='from_2027-04';items.push({id:t.id,kind:'search',eligible,priority:t.id==='income_approval'&&tasks.reportedLowestApproval===null?100:t.id==='income_comparable_refusal'&&tasks.strictCount===0?90:50,query:t.query,need:t.need,reason:eligible?'stage_eligible':'full_guideline_not_effective'})}
 // Ranked profiles are human search targets, never fictitious observations or executable shell jobs.
 for(let i=0;i<Math.min(budget,batch.selected.length);i++){const b=batch.selected[i];items.push({id:'profile_'+(i+1),kind:'review_target',eligible:full,priority:Math.round(100*b.newPairs/Math.max(1,batch.totalPairs)),scenario:b.scenario,marginalPairs:b.newPairs,reason:full?'prospective_profile_only':'full_guideline_not_effective'})}
 items.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||b.priority-a.priority||a.id.localeCompare(b.id));
 return {schemaVersion:1,day,designDigest:receipt.sha256,profileBudget:budget,items,publication:'not_applied',dispatch:'descriptive_only',note:'No OER claim or EF mailbox submission. Search priority is a deterministic heuristic, not probability; current discovery activation remains the existing collector.'};
}
module.exports={plan};
