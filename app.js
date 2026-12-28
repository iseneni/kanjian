'use strict';
const $=s=>document.querySelector(s),output=$('#output'),heading=$('#heading'),browse=$('#browse'),multi=$('#multiText');
let all=false,filter='all',mode='journal',lastRows=null;
const drafts={journal:'',ref:''};
const batchExample='法制博览\n法学研究\n楚天法治\n法学（汉斯）';
const refExample='[1] 李某.社区公共空间使用纠纷的协商机制研究[J].法制博览,2024(08):52-54.';
const labels={listed:'列入负面清单',proposed:'拟新增 · 待核实',review:'部分匹配 · 待核实',miss:'未命中目录',unknown:'识别失败 · 待核实',skip:'非期刊文献',wrong:'输入格式待核实'};
function elem(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function button(txt,cls,fn){const b=elem('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b}
function badge(state){return elem('span','status '+state,labels[state])}
function card(j){
 const el=elem('article','resultcard'),title=elem('div','resulttitle');
 title.append(elem('h3','',j.name),badge(j.status));el.append(title);
 const d=elem('dl','meta');
 for(const [k,v] of [['主管（主办）单位',j.org],['出刊频率',j.frequency],['原表位置',(j.status==='listed'?'正式目录':'拟新增名单')+' · 第 '+j.number+' 条']])d.append(elem('dt','',k),elem('dd','',v));
 el.append(d);return el
}
function overview(){
 const box=elem('div','overview');
 for(const [n,t,desc] of [[111,'正式目录','期刊记录'],[30,'拟新增名单','待核实记录']]){const s=elem('div','stat'),p=elem('div');p.append(elem('b','',t),elem('span','',desc));s.append(elem('strong','',String(n)),p);box.append(s)}
 output.append(box)
}
function render(){
 output.replaceChildren();browse.textContent=all?'收起目录':'查看全部目录';
 if(!all){
  heading.textContent=lastRows?'检测结果':'目录概览';
  if(lastRows)renderReport(lastRows);else overview();return
 }
 let items=JOURNALS;heading.textContent='全部目录';
 output.append(elem('p','notice','共 '+items.length+' 条记录（含原表重复条目）'));
 const tabs=elem('div','tabs');for(const [id,label] of [['all','全部'],['listed','正式目录'],['proposed','拟新增名单']]){const b=button(label,filter===id?'active':'',()=>{filter=id;render()});b.setAttribute('aria-pressed',String(filter===id));tabs.append(b)}output.append(tabs);if(filter!=='all')items=items.filter(j=>j.status===filter);
 const frag=document.createDocumentFragment();items.forEach(j=>frag.append(card(j)));output.append(frag)
}
function renderReport(rows){
 const counts=Object.fromEntries(Object.keys(labels).map(k=>[k,rows.filter(r=>r.state===k).length]));
 const summary=elem('div','report-summary');
 for(const [label,n,cls] of [['检测条目',rows.length,'total'],['正式命中',counts.listed,'listed'],['未命中',counts.miss,'miss'],['待核实',counts.proposed+counts.review+counts.unknown+counts.wrong,'proposed'],...(counts.skip?[['非期刊',counts.skip,'skip']]:[])]){
  const stat=elem('div','report-stat '+cls);stat.append(elem('strong','',String(n)),elem('span','',label));summary.append(stat)
 }
 output.append(summary);
 const note=elem('p','notice','逐项核对结果；只有完整刊名匹配才计入正式命中。未命中不代表期刊合格。');output.append(note);
 const wrap=elem('div','report-wrap'),table=elem('table','report-table'),head=elem('thead'),hrow=elem('tr');
 const ref=mode==='ref';
 for(const c of ['序号',...(ref?['论文题目']:[]),'期刊名称','检测结果']){const th=elem('th','',c);th.scope='col';hrow.append(th)}
 head.append(hrow);table.append(head);const body=elem('tbody');
 for(const r of rows){
  const tr=elem('tr');const cell=(label,val,cls)=>{const d=elem('td',cls,val);d.dataset.label=label;return d};
  tr.append(cell('序号',r.id,'num'));
  if(ref){const td=cell('论文题目',r.title||'—','paper');if(r.raw){const detail=elem('details','raw-ref'),sum=elem('summary','','原始条目');detail.append(sum,elem('p','',r.raw));td.append(detail)}tr.append(td)}
  const journal=cell('期刊名称',r.journal||'—','journal');tr.append(journal);
  const result=cell('检测结果',undefined,'result-status');result.append(badge(r.state));
  if(r.hits.length){const details=elem('details','hit-details');details.append(elem('summary','','查看目录记录（'+r.hits.length+'）'));for(const j of r.hits){details.append(elem('p','',j.name+' · '+(j.status==='listed'?'正式目录':'拟新增名单')+' 第 '+j.number+' 条 · '+j.frequency+' · '+j.org))}result.append(details)}
  if(r.state==='unknown')result.append(elem('p','small-note','请核对文献格式或补充刊名'));
  if(r.state==='wrong')result.append(elem('p','small-note','疑似参考文献，请切换至按参考文献检测'));
  tr.append(result);body.append(tr)
 }
 table.append(body);wrap.append(table);output.append(wrap)
}
function updateCount(){const n=mode==='journal'?splitBatch(multi.value).length:splitRefs(multi.value).length;$('#multiCount').textContent=n+' 条'+(mode==='journal'?'（去重后）':'')}
function setMode(next){
 drafts[mode]=multi.value;mode=next;all=false;filter='all';lastRows=null;
 for(const b of document.querySelectorAll('[data-mode]')){const active=b.dataset.mode===mode;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1}
 $('#search-panel').setAttribute('aria-labelledby','tab-'+mode);
 const ex=$('#examples');ex.replaceChildren(elem('span','','试试'));
 multi.value=drafts[mode];multi.rows=mode==='journal'?3:5;
 multi.classList.toggle('journal-input',mode==='journal');
 $('#multiLabel').textContent=mode==='journal'?'期刊名称':'参考文献';
 multi.placeholder=mode==='journal'?'输入期刊名称，如 法制博览\n多个刊名请分行填写':'粘贴一条或多条参考文献';
 if(mode==='journal'){
  for(const value of ['法制博览','法学研究'])ex.append(button(value,'',()=>{multi.value=value;lastRows=null;all=false;updateCount();render()}))
  ex.append(button('批量示例','',()=>{multi.value=batchExample;lastRows=null;all=false;updateCount();render()}));
 }else{
  ex.append(button('填入虚构示例','',()=>{multi.value=refExample;lastRows=null;all=false;updateCount();render()}));
  ex.append(elem('span','example-note','仅演示格式，非真实文献'))
 }
 updateCount();
 $('#modeHelp').textContent=mode==='journal'?'支持完整或部分刊名，单条或批量均可查询。':'支持知网常见格式 [J] / [J/OL]、法学引注，或手动输入论文题目 | 期刊名称。';
 render()
}
multi.addEventListener('input',()=>{updateCount();if(lastRows||all){lastRows=null;all=false;render()}});
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();all=false;filter='all';if(!multi.value.trim()){multi.focus();return}
 lastRows=mode==='journal'?splitBatch(multi.value).map((journal,i)=>({id:String(i+1),journal,...(looksLikeReference(journal)?{state:'wrong',hits:[]}:classify(journal))})):inspectRefs(multi.value);
 render();heading.scrollIntoView({block:'nearest',behavior:'smooth'})
});
$('#multiClear').addEventListener('click',()=>{multi.value='';lastRows=null;all=false;updateCount();render();multi.focus()});
browse.addEventListener('click',()=>{all=!all;filter='all';render()});
for(const b of document.querySelectorAll('[data-mode]')){
 b.addEventListener('click',()=>setMode(b.dataset.mode));b.addEventListener('keydown',e=>{const modes=['journal','ref'];let i=modes.indexOf(mode);if(e.key==='ArrowRight'||e.key==='ArrowLeft')i=1-i;else if(e.key==='Home')i=0;else if(e.key==='End')i=1;else return;e.preventDefault();setMode(modes[i]);$('#tab-'+modes[i]).focus()})
}
function theme(value){if(!['green','pink','blue','yellow'].includes(value))value='green';document.documentElement.dataset.theme=value;for(const b of document.querySelectorAll('button[data-theme]'))b.setAttribute('aria-pressed',String(b.dataset.theme===value));try{localStorage.setItem('kanjian-theme',value)}catch{}}
for(const b of document.querySelectorAll('button[data-theme]'))b.addEventListener('click',()=>theme(b.dataset.theme));
let saved='green';try{saved=localStorage.getItem('kanjian-theme')||'green'}catch{}theme(saved);setMode('journal');
