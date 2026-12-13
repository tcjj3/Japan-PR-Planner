'use strict';
const D=require('./design'),F=require('./feasible'),check=(x,m)=>{if(!x)throw Error(m)};
function partition(s,cs,q,u){return cs.map(c=>D.prediction(s,c,q,u))}
function plan(s,c,db,reg,d,{structure='couple_only',household=2,budget=4,route='all'}={}){
 D.validate(d);check(d.structures.includes(structure)&&d.households.includes(household)&&(structure!=='couple_only'||household===2)&&Number.isInteger(budget)&&budget>=1&&budget<=8,'Invalid batch query');
 const cs=F.grid(s,c,db,reg,{structure,route}).candidates.filter(x=>x.status!=='conditional_tension');check(cs.length<=1000,'Batch grid too large');
 const target=F.incomeTarget(s,household,structure,c.defaults),qs=[],seen=new Set();
 for(const age of d.ages)for(const pension of d.pensions)for(const assets of d.assets)for(const offset of d.incomeOffsets){const q={structure,household,age,pension,assets,income:Math.max(0,Math.round((target+offset)*100)/100)},v=partition(s,cs,q,d.uncertainty),key=v.join(',');if(!seen.has(key)){seen.add(key);qs.push({q,v})}}
 check(qs.length<=3000,'Batch design too large');
 const pairs=[];for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++)pairs.push([i,j]);
 const covered=new Uint8Array(pairs.length),selected=[];let total=0;
 const separates=(v,i,j)=>v[i]!=='unknown'&&v[j]!=='unknown'&&v[i]!==v[j];
 for(let k=0;k<budget;k++){let best=null,gain=0;for(const x of qs){if(x.used)continue;let g=0;for(let z=0;z<pairs.length;z++){if(covered[z])continue;const [i,j]=pairs[z];if(separates(x.v,i,j))g++}if(g>gain){gain=g;best=x}}
 if(!best)break;best.used=true;for(let z=0;z<pairs.length;z++){const [i,j]=pairs[z];if(separates(best.v,i,j))covered[z]=1}total+=gain;selected.push({scenario:best.q,newPairs:gain,cumulativePairs:total,fraction:pairs.length?total/pairs.length:0,standalonePairs:pairs.filter(([i,j])=>separates(best.v,i,j)).length})}
 return {status:'prospective_greedy_pair_coverage',structure,household,route,budget,gridPoints:cs.length,uniquePatterns:qs.length,totalPairs:pairs.length,distinguishedPairs:total,selected,officialThreshold:null,note:'Equal unordered parameter-point pairs, robust opposite predictions only; greedy coverage, not globally optimal or approval probability. One cohort per run; no actual cases generated.'};
}
module.exports={plan,partition};
