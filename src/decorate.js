'use strict';
const pages=['index.html','optimizer.html','decision.html','timeline.html','compare.html','evidence.html'];
function decorate(html,file,parts,snapshot){
 if(!pages.includes(file)||!html.includes('</body>')||!html.includes('</head>'))throw Error('Invalid workspace page');
 if(html.includes('<!-- JPPR_WORKSPACE_BEGIN -->'))throw Error('Page already decorated; regenerate base page first');
 if(file==='compare.html'){
  if(!html.includes('let imported=null,report=null;')||!html.includes('H.compare(a,b);'))throw Error('Compare adapter anchor changed');
  html=html.replace('let imported=null,report=null;','let imported=null,report=null,workspaceFixed=null;').replace('H.compare(a,b);','H.compare(a,b,a.snapshotId===globalThis.JPPRPage?.snapshot?workspaceFixed||undefined:undefined);');
  html=html.replace('Fixed left','Fixed left').replace('固定左侧快照的示例家庭和个人参数','默认固定左侧快照的示例家庭和个人参数，也可显式载入工作区');
 }
 if(file==='index.html'||file==='optimizer.html')html=html.replace('JAPAN PR PLANNER / v0.2.0','历史年金模型 / v0.2.0').replace('未来自动采集尚未实现。','自动采集与审核由独立监控流程负责。');
 if(file==='compare.html')html=html.replace('<a href="index.html">← 返回收入与年金测算</a>','');
 const esc=s=>s.replace(/<\/script/gi,'<\\/script');
 const code=['globalThis.JPPRPage='+JSON.stringify({file,snapshot})+';',parts.core,parts.adapters[file],parts.ui].filter(Boolean).map(s=>'<script>\n'+esc(s)+'\n</script>').join('\n');
 return html.replace('</head>',()=>'<style>\n'+parts.css+'\n</style></head>').replace('</body>',()=>'\n<!-- JPPR_WORKSPACE_BEGIN -->\n'+code+'\n<!-- JPPR_WORKSPACE_END -->\n</body>');
}
module.exports={pages,decorate};
