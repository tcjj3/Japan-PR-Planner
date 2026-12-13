/* Shared local navigation and workspace controls; loaded after page UI. */
(function(){
'use strict';
const W=JPPRWorkspace,A=globalThis.JPPRWorkspaceAdapter,meta=globalThis.JPPRPage,el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x};
const box=el('aside');box.id='jppr-workspace';box.setAttribute('aria-label','本地工作区');const brand=el('div','JAPAN PR PLANNER / v1.2.0');brand.className='jppr-brand';box.append(brand);
const nav=el('nav');nav.setAttribute('aria-label','主导航');for(const [file,name] of [['index.html','收入与年金'],['optimizer.html','家庭经济优化'],['decision.html','联合测算'],['timeline.html','移居时间轴'],['compare.html','政策对比'],['evidence.html','证据登记']]){const a=el('a',name);a.href=file;if(file===meta.file)a.setAttribute('aria-current','page');nav.append(a)}box.append(nav);
const info=el('p','数据版本：'+meta.snapshot+' · 万日元 · 本地情景，不上传');info.className='jppr-info';box.append(info);
const tools=el('div');tools.className='jppr-controls';const msg=el('p');msg.id='jppr-message';msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
let w=W.empty(),storageOK=true,volatile=false;
function readStore(){if(volatile)return w;try{const raw=localStorage.getItem(W.KEY);return raw?W.validate(JSON.parse(raw)):W.empty()}catch(e){storageOK=false;msg.textContent='无法读取本地工作区：'+e.message+'；可使用文件导入导出。';return w}}
w=readStore();
function persist(n){W.validate(n);try{localStorage.setItem(W.KEY,JSON.stringify(n));storageOK=true;volatile=false}catch(e){storageOK=false;volatile=true}w=n;return storageOK?'已保存到本地浏览器。':'仅保存在当前页面，请导出文件避免丢失。'}
function action(name,fn){const b=el('button',name);b.type='button';b.onclick=async()=>{try{const text=await fn();if(text!==undefined)msg.textContent=text}catch(e){msg.textContent='操作失败：'+e.message}};tools.append(b);return b}
function loadSlot(type){w=readStore();return W.get(w,type,meta.snapshot)}
if(A?.type){
 action('保存当前情景',()=>{w=readStore();return persist(W.put(w,A.type,A.capture(),meta.snapshot))});
 action('恢复已保存情景',()=>{A.apply(loadSlot(A.type));return '已恢复 '+A.type+' 情景。'});
 for(const from of A.from||[])action('从'+({pension:'收入与年金',decision:'联合测算',timeline:'时间轴'}[from])+'复制',()=>{const src=loadSlot(from),result=W.transfer(from,A.type,src,A.capture());A.apply(result.payload);return '已复制到当前页面（未自动保存工作区）。'+result.notes.join(' ')});
}
if(A?.compare)action('使用已保存年金情景',()=>{A.compare(loadSlot('pension'));return '已使用保存的个人与情景参数；两侧政策、统计仍来自各自快照。'});
if(A?.clearCompare)action('恢复快照默认情景',()=>{A.clearCompare();return '已恢复左侧快照默认情景。'});
action('导出工作区',()=>{w=readStore();const url=URL.createObjectURL(new Blob([JSON.stringify(w,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='jppr-workspace.local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return '已请求导出本地工作区文件。'});
const input=el('input');input.type='file';input.accept='.json,application/json';input.hidden=true;input.id='jppr-import';box.append(input);
action('导入工作区',()=>{input.click()});
input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>1000000)throw Error('文件过大');const n=W.validate(JSON.parse(await f.text()));if(!confirm('替换已保存的工作区情景？当前页面输入不会自动改变。'))return;msg.textContent=persist(n)+' 请使用恢复或复制按钮应用具体情景。'}catch(e){msg.textContent='导入失败：'+e.message}finally{input.value=''}};
action('清空工作区',()=>{if(!confirm('清除工作区保存的情景？当前页面输入及旧版年金本地存储不受影响。'))return;return persist(W.empty())});
const theme=el('select');theme.id='jppr-theme';theme.setAttribute('aria-label','界面主题');for(const [v,n] of [['auto','跟随系统'],['light','少女粉 · 浅色'],['dark','少女粉 · 深色']]){const o=el('option',n);o.value=v;theme.append(o)}
function setTheme(v){if(!['auto','light','dark'].includes(v))v='auto';document.documentElement.dataset.jpprTheme=v;theme.value=v}
try{setTheme(localStorage.getItem('jppr-theme')||'auto')}catch{setTheme('auto')}
theme.onchange=()=>{setTheme(theme.value);try{localStorage.setItem('jppr-theme',theme.value)}catch{msg.textContent='主题仅对当前页面生效。'}};tools.append(theme);box.append(tools,msg);
document.querySelector('main').prepend(box);
})();
