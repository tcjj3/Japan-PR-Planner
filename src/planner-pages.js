'use strict';
function makePage(html,optimizer){
 const panels=[];
 html=html.replace(/<section class="panel"><h2>(?:08|09|10|11) \/[\s\S]*?<\/section>/g,m=>{panels.push(m);return ''});
 if(panels.length!==4)throw Error('Optimization panel anchors changed');
 const link='<section class="panel"><h2>家庭经济结构优化</h2><p>薪酬结构、双收入、资产替代、HSP 与压力测试已集中至独立工作台。</p><a href="optimizer.html">打开家庭经济结构优化器 →</a><p class="muted">同一浏览器共享家庭情景及储蓄分析条件。</p></section>';
 html=html.replace('<footer>',(optimizer?'<div class="stack opt-wide">'+panels.join('')+'</div>':'<div hidden>'+panels.join('')+'</div>'+link)+'<footer>');
 html=html.replace('<body>','<body data-page="'+(optimizer?'optimizer':'pension')+'">');
 if(optimizer){
  html=html.replace('Japan PR Planner · 永住经济资格测算','Japan PR Planner · 家庭经济结构优化').replace('日本永住 · 收入与年金测算','家庭经济结构优化工作台');
  html=html.replace(/<section class="panel"><h2>(?:04|05|06|12) \/[\s\S]*?<\/section>/g,m=>'<div hidden>'+m+'</div>');
  html=html.replace('<div class="layout">','<div class="note">编辑基础家庭及储蓄条件后，使用下方全宽优化工作台。<a href="index.html">返回收入与年金测算</a>。联合求解仅在点击运行时执行。</div><div class="layout">');
 }
 return html;
}
module.exports={makePage};
