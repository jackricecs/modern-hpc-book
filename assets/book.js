'use strict';
const $=id=>document.getElementById(id);
const all=(q,n=document)=>Array.from(n.querySelectorAll(q));
const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const read=k=>{try{return localStorage.getItem('hpc01:'+k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem('hpc01:'+k,v)}catch{}};
const parts=JSON.parse($('catalog').textContent);
const chapters=parts.flatMap(p=>p.items);
const qTitle=c=>safe(c.id+'  '+c.title);
const caption=p=>p.id+'　'+p.title;
const popup=$('popup');
if(location.hostname==='jackricecs.github.io'){
  $('offline').href='modern-hpc-book.html';
  $('offline').download='modern-hpc-book.html';
  $('offline').hidden=false;
}
function hideSide(){document.body.classList.remove('open')}
$('menu').onclick=()=>document.body.classList.toggle('open');
$('shade').onclick=hideSide;
const articles=all('main article');
const published=c=>!!$('ch'+c.id);
$('compactToc').onclick=hideSide;
$('tree').innerHTML=parts.map((p,i)=>'<details '+(!i?'open':'')+'><summary><span>'+p.id+'</span>'+safe(p.title)+'</summary>'+
  p.items.map(c=>'<button data-open="'+c.id+'">'+qTitle(c)+(published(c)?'':'<small>提纲</small>')+'</button>').join('')+'</details>').join('');
$('expand').onclick=()=>{
  const open=$('expand').textContent==='展开全部';
  all('#tree details').forEach(d=>d.open=open);
  $('expand').textContent=open?'收起全部':'展开全部';
};
function show(name,html){
  hideSide();
  $('caption').textContent=name;
  $('pane').innerHTML=html;
  if(!popup.open)popup.showModal();
  $('pane').scrollTop=0;
}
function jump(id){
  if(popup.open)popup.close();
  hideSide();
  if($(id).closest('.only-code'))walkTools.querySelector('button').click();
  if(location.hash==='#'+id)route();
  else location.hash=id;
}
$('close').onclick=()=>popup.close();
popup.onclick=e=>{if(e.target===popup)popup.close()};
function outline(){
  show('全书大纲 · 12 篇 / 60 主章 / 3 实战章 / 6 份附录',parts.map(p=>'<h3>'+safe(caption(p))+'</h3>'+
    (p.question?'<p class="part-question">'+safe(p.question)+'</p>':'')+
    p.items.map(c=>'<button class="result" data-open="'+c.id+'"><b>'+qTitle(c)+'</b><small>'+(published(c)?'可阅读':'提纲')+'</small><div>'+safe(c.topics)+'</div></button>').join('')+(p.project?'<p>篇末工程　'+safe(p.project)+'</p>':'')).join(''));
}
$('outline').onclick=outline;
$('guide').onclick=()=>show('编写指南','<div class="guide">'+window.guide.split('\n').map(l=>l.startsWith('#')?'<h3>'+safe(l.replace(/^#+ /,''))+'</h3>':'<p>'+safe(l)+'</p>').join('')+'</div>');
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-open],[data-jump],[data-copy]');
  if(!btn)return;
  if(btn.dataset.jump)return jump(btn.dataset.jump);
  if(btn.dataset.copy)return copy(btn);
  const c=chapters.find(c=>c.id===btn.dataset.open);
  if(published(c))return jump('ch'+c.id);
  const p=parts.find(p=>p.items.includes(c));
  show(caption(p),'<div class="over">章节提纲 · 正文待写</div><h2>'+qTitle(c)+'</h2>'+(p.question?'<p class="part-question">'+safe(p.question)+'</p>':'')+'<p>'+safe(c.topics)+'</p>'+(p.project?'<div class="note"><b>本篇综合项目</b>'+safe(p.project)+'</div>':'')+'<button class="solid" data-open="01">阅读第一章</button> <button id="backlist">全书大纲</button>');
  $('backlist').onclick=outline;
});
async function copy(btn){
  const target=$(btn.dataset.copy), str=target.textContent, old=btn.textContent;
  try{await navigator.clipboard.writeText(str);btn.textContent='已复制'}
  catch{
    const r=document.createRange();r.selectNodeContents(target);
    getSelection().removeAllRanges();getSelection().addRange(r);
    btn.textContent=document.execCommand('copy')?'已复制':'已选中，请复制';
  }
  setTimeout(()=>btn.textContent=old,1600);
}
const sectionNum=(article,i)=>article.dataset.chapter.replace(/^0/,'')+'.'+(i+1);
function indexPassages(s,label){
  return all('p,h3,li,pre,summary,tr,.katex-display',s).map(el=>{
    const t=el.cloneNode(true);
    all('.katex-html',t).forEach(x=>x.remove());
    return {id:el.closest('details[id]')?.id||s.id,label,text:t.textContent.replace(/\s+/g,' ')};
  });
}
const passages=[
  ...indexPassages($('score-story'),'第 1 章 · '+$('score-story').querySelector('h2').textContent),
  ...indexPassages($('book-path'),'全书导读'),
  ...articles.filter(a=>!a.classList.contains('appendix')).flatMap(article=>all('section',article).flatMap((s,i)=>
    indexPassages(s,sectionNum(article,i)+'  '+s.querySelector('h2').textContent)))
];
for(const s of all('.walk')){
  const label='第 '+s.closest('article').dataset.chapter+' 章附录 · '+s.dataset.label+' · '+s.querySelector('h2').textContent;
  passages.push({id:s.id,label,text:s.querySelector('p').textContent});
  for(const row of all('.pair',s)){
    passages.push({id:row.id,label:'附录 · '+s.dataset.label+' L'+row.querySelector('a').textContent,
      text:row.querySelector('code').textContent+'　'+row.querySelector('.annotation').textContent});
  }
}
function find(){
  show('搜索正文、代码解读和全书提纲','<input id="query" placeholder="试试 补码、ripple 或 Highway" aria-label="关键字"><div id="hits"></div>');
  const input=$('query');input.focus();
  input.oninput=()=>{
    const q=input.value.trim().toLowerCase();
    const hits=passages.filter(p=>q&&(p.text+' '+p.label).toLowerCase().includes(q));
    const items=chapters.filter(c=>!q||(c.id+c.title+c.topics).toLowerCase().includes(q));
    $('hits').innerHTML=hits.slice(0,22).map(p=>{
      const start=Math.max(0,p.text.toLowerCase().indexOf(q)-25);
      return '<button class="result" data-jump="'+p.id+'"><b>'+safe(p.label)+'</b><div>'+safe(p.text.slice(start,start+95))+'</div></button>';
    }).join('')+items.map(c=>'<button class="result" data-open="'+c.id+'">'+qTitle(c)+'<small>'+(published(c)?'正文':'提纲')+'</small></button>').join('')||'<p>没有找到内容，请换一个关键词。</p>';
  };
  input.onkeydown=e=>{if(e.key==='Enter')$('hits').querySelector('button')?.click()};
  input.oninput();
}
$('find').onclick=find;
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}
  if(e.key==='Escape')hideSide();
});
function theme(t){
  document.documentElement.dataset.mode=t;
  $('theme').title=t==='dark'?'切换浅色模式':'切换深色模式';
  save('mode',t);
}
theme(read('mode')||'light');
$('theme').onclick=()=>theme(read('mode')==='dark'||document.documentElement.dataset.mode==='dark'?'light':'dark');
let size=Number(read('size'))||0;
function font(){document.documentElement.style.setProperty('--body',[17,19,21,15][size]+'px')}
font();
$('font').onclick=()=>{size=(size+1)%4;font();save('size',size)};
const maxScroll=()=>document.documentElement.scrollHeight-innerHeight;
let current,sections,timer,progressKey,walkTools,activeWalk;
function setupWalk(id){
  let label='';
  current.classList.remove('only-code');
  const toggle=walkTools.querySelector('button');
  toggle.setAttribute('aria-pressed','false');
  toggle.textContent='只看代码';
  $('codeToc').innerHTML='<a class="walk-home" href="#code'+id+'">第 '+id+' 章附录 · 逐行解读</a>'+sections.map(s=>{
    const heading=label===s.dataset.label?'':'<b>'+safe(s.dataset.label)+'</b>';
    label=s.dataset.label;
    return heading+'<a href="#'+s.id+'">'+safe(s.querySelector('h2').textContent)+'<small>'+s.dataset.range+'</small></a>';
  }).join('');
  $('codeToc').onclick=hideSide;
  walkTools.querySelector('select').onchange=e=>jump(e.target.value);
  toggle.onclick=e=>{
    const first=all('.pair',current).find(r=>r.getBoundingClientRect().bottom>145);
    const y=first?.getBoundingClientRect().top;
    const compact=current.classList.toggle('only-code');
    e.currentTarget.setAttribute('aria-pressed',compact);
    e.currentTarget.textContent=compact?'显示解读':'只看代码';
    if(first&&y<innerHeight)scrollBy(0,first.getBoundingClientRect().top-y);
    progress();
  };
}
function route(){
  const target=$(location.hash.slice(1));
  const article=target?.closest('article')||articles[0];
  const from=activeWalk;
  if(current!==article){
    if(current)stop();
    current=article;
    const id=article.dataset.chapter;
    walkTools=article.querySelector('.walk-tools');
    activeWalk=null;
    document.body.classList.toggle('reading-code',!!walkTools);
    $('codeToc').hidden=!walkTools;
    $('side').scrollTop=0;
    articles.forEach(a=>a.hidden=a!==current);
    all('[data-links]').forEach(el=>el.hidden=el.dataset.links!==id);
    all('#tree button').forEach(b=>{
      if(b.classList.toggle('current',b.dataset.open===id)){
        b.setAttribute('aria-current','page');
        b.closest('details').open=true;
      }
      else b.removeAttribute('aria-current');
    });
    document.title=id+(walkTools?' 附录 · 逐行解读 · ':' ')+article.querySelector('h1').textContent+' · '+document.querySelector('.subtitle').textContent;
    sections=all('section',article);
    if(walkTools)setupWalk(id);
    else $('compactToc').innerHTML=$('toc').innerHTML=(id==='01'?'<a href="#score-story"><span>开篇</span>给候选词打分</a>':'')+sections.map((s,i)=>
      '<a href="#'+s.id+'"><span>'+sectionNum(article,i)+'</span>'+safe(s.querySelector('h2').textContent)+'</a>').join('')+
      '<a href="#code'+id+'"><span>附录</span>代码逐行解读 →</a>';
    progressKey=walkTools?article.id:id==='01'?'progress':'progress:'+id;
    const last=Number(read(progressKey));
    for(const b of [$('resume'),$('compactResume')]){
      b.hidden=!(last>0.008);
      b.textContent='续读至 '+Math.round(last*100)+'% →';
      b.onclick=()=>{hideSide();scrollTo(0,last*maxScroll());$('resume').hidden=$('compactResume').hidden=true};
    }
  }
  if(target?.closest('details'))target.closest('details').open=true;
  if(from&&target?.id==='block-'+from.dataset.block){
    if(from.dataset.compiler)document.querySelector('[data-tool="'+from.dataset.compiler+'"]').click();
    const line=Number(from.dataset.range.split('–')[0]);
    target.scrollTop=(line-1)*parseFloat(getComputedStyle(target).lineHeight);
  }
  if(target)(target.closest('pre')||target).scrollIntoView();
  else if(!location.hash)scrollTo(0,0);
  progress();
}
function progress(){
  const v=Math.min(1,Math.max(0,scrollY/Math.max(1,maxScroll())));
  $('progress').style.width=v*100+'%';$('percent').textContent=Math.round(100*v)+'%';
  document.querySelector('.right progress').value=v*100;
  const hasIntro=current.id==='ch01';
  let idx=hasIntro?-1:0;sections.forEach((s,i)=>{if(s.getBoundingClientRect().top<=(walkTools?175:125))idx=i});
  if(!walkTools)all('#toc a').forEach((a,i)=>a.classList.toggle('active',i===idx+Number(hasIntro)));
  else if(activeWalk!==sections[idx]){
    activeWalk=sections[idx];
    $('codeToc').querySelector('.active')?.classList.remove('active');
    const link=$('codeToc').querySelector('[href="#'+activeWalk.id+'"]');
    link.classList.add('active');
    const side=$('side');
    if(link.offsetTop<side.scrollTop||link.offsetTop+link.offsetHeight>side.scrollTop+side.clientHeight)
      side.scrollTop=link.offsetTop-side.clientHeight/2;
    walkTools.querySelector('select').value=activeWalk.id;
    walkTools.querySelector('.origin').href='#block-'+activeWalk.dataset.block;
  }
  return v;
}
addEventListener('scroll',()=>{
  const v=progress(),key=progressKey;
  if(!v)return;
  clearTimeout(timer);timer=setTimeout(()=>save(key,v),180);
},{passive:true});
addEventListener('pagehide',()=>{if(scrollY>0)save(progressKey,progress())});
addEventListener('resize',progress);
addEventListener('hashchange',route);
document.querySelector('main').addEventListener('toggle',progress,true);

// Read a low n-bit word as a signed two's-complement integer.
const signedValue=(word,n)=>word>=2**(n-1)?word-2**n:word;
const prettyInteger=x=>String(x).replace('-','−');
function drawScore(){
  const width=Number(document.querySelector('[data-score-width][aria-pressed=true]').dataset.scoreWidth);
  const last=Number($('scoreLast').value);
  $('scoreLastValue').textContent=last;
  let exact=0,saved=0;
  $('scoreRows').innerHTML=[[10,12],[7,1],[last,1]].map(([x,w])=>{
    const product=x*w,before=exact;
    exact+=product;
    saved=signedValue((saved+product)%2**width,width);
    return '<tr><td>'+x+' × '+w+'</td><td>'+before+' + '+product+' = '+exact+'</td><td class="'+(saved===exact?'':'invalid')+'">'+prettyInteger(saved)+'</td></tr>';
  }).join('');
  $('scoreVerdict').textContent='“茶” '+prettyInteger(saved)+' 分，“水” 100 分。选“'+(saved>100?'茶':'水')+'”。';
  $('scoreVerdict').classList.toggle('invalid',saved!==exact);
}
const scoreWidths=all('[data-score-width]');
scoreWidths.forEach(b=>b.onclick=()=>{
  scoreWidths.forEach(option=>option.setAttribute('aria-pressed',option===b));
  drawScore();
});
$('scoreLast').oninput=drawScore;
$('scoreReset').onclick=()=>{$('scoreLast').value=1;scoreWidths[0].click()};
drawScore();

// One byte, two decoding rules.
let byte=128;
function weights(){
  const terms=[];
  $('weights').innerHTML=Array.from({length:8},(_,j)=>{
    const k=7-j, b=(byte>>k)&1;
    if(b)terms.push(2**k);
    return '<button aria-label="翻转第 '+k+' 位，位权 '+2**k+'" aria-pressed="'+!!b+'" data-index="'+k+'"><small>'+2**k+'</small><b>'+b+'</b></button>';
  }).join('');
  $('unsigned').textContent=byte;
  $('signed').textContent=signedValue(byte,8);
  $('hex').textContent='0x'+byte.toString(16).toUpperCase().padStart(2,'0');
  const expanded=terms.length>1?terms.join(' + '):terms.length?'1 × '+byte:'所有位都是 0';
  const signedMath=byte<128?'最高位是 0，仍为 '+byte:
    (byte===128?'128 − 256':'−'+expanded)+' = '+prettyInteger(byte-256);
  $('weightMath').textContent='无符号　'+expanded+' = '+byte+'\n补码　　'+signedMath;
  all('[data-byte]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.byte)===byte));
}
all('[data-byte]').forEach(b=>b.onclick=()=>{byte=Number(b.dataset.byte);weights()});
$('weights').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const i=Number(b.dataset.index);byte^=1<<i;weights();
  $('weights').children[7-i].focus({preventScroll:true});
};
$('restore').onclick=()=>{byte=128;weights()};weights();

// All arithmetic stays exact up to 2^33. Use bitwise operators on single bits only.
function trace(n,a,b){
  const rows=[];let c=0,sum=0;
  for(let i=0;i<n;i++){
    const x=Math.floor(a/2**i)%2,y=Math.floor(b/2**i)%2;
    const p=x^y,g=x&y,t=p&c,s=p^c,o=g|t;
    sum+=s*2**i;
    rows.push({a:x,b:y,c,p,g,t,s,o,sum});c=o;
  }
  return rows;
}
let n=8,rows=[],done=0,interval;
function stop(){clearInterval(interval);interval=null;$('play').textContent=done===n?'▶ 重播':'▶ 播放'}
function setCase(j){
  const h=2**(n-1);
  [$('a').value,$('b').value]=[[h-1,1],[2*h-1,1],[h,h],[3,2]][j];setup();
}
function setup(){
  done=0;stop();
  const m=2**n;
  const a=$('a').valueAsNumber,b=$('b').valueAsNumber;
  const valid=[a,b].every(x=>Number.isInteger(x)&&x>=0&&x<m);
  $('a').max=$('b').max=m-1;
  const dec=x=>signedValue(x,n);
  $('domain').textContent=valid?'输入范围 0 至 '+(m-1)+'   ·   补码读法  ('+dec(a)+') + ('+dec(b)+')':'请输入 0 至 '+(m-1)+' 之间的整数';
  $('domain').classList.toggle('invalid',!valid);
  ['step','play','range','reset'].forEach(k=>$(k).disabled=!valid);
  rows=valid?trace(n,a,b):[];
  $('range').max=n;
  draw();
}
function draw(){
  const valid=rows.length>0;
  $('range').value=done;$('count').textContent=done+' / '+n;
  $('step').disabled=!valid||done===n;
  document.querySelector('.circuit').hidden=!valid;
  if(!valid){$('board').innerHTML=$('summary').textContent='';return}
  const index=Math.max(0,done-1),r=rows[index];
  $('board').innerHTML=[['位','i'],['A','a'],['B','b'],['进位入','c'],['和','s'],['进位出','o']].map(([name,key])=>
    '<div class="bits"><b>'+name+'</b>'+rows.map((v,i)=>{
      const visible=['a','b','i'].includes(key)||i<done;
      return '<span class="'+(i===index?'here ':'')+(visible&&v[key]?'one':'')+'">'+(key==='i'?i:visible?v[key]:'·')+'</span>';
    }).reverse().join('')+'</div>').join('');
  const wrap=$('board').parentNode;
  wrap.scrollLeft=Math.max(0,wrap.scrollWidth-(index+1)*($('board').offsetWidth-54)/n-wrap.clientWidth/2);
  all('[data-bit]').forEach(path=>path.classList.toggle('hot',!!r[path.dataset.bit]));
  for(const k of ['a','b','c','p','g','s','o'])$('wire'+k).textContent=k.toUpperCase()+'='+r[k];
  $('explain').textContent=(done?'第 '+index+' 位':'预览第 0 位')+'　'+r.a+' + '+r.b+' + '+r.c+' = '+r.s+' + 2 × '+r.o+'　'+(r.g?'生成进位':r.p?'传播输入进位':'清除进位');
  const sum=r.sum;
  $('summary').textContent=done===n?'无符号 '+sum+'　补码 '+signedValue(sum,n)+'　CF = '+r.o+'　OF = '+(r.c^r.o):done?'低 '+done+' 位的和为 '+sum+'，送往下一位的进位为 '+r.o+'。':'从右端第 0 位开始。高亮信号为 1，点号表示尚未计算。';
}
function tick(){done=Math.min(n,done+1);draw();if(done===n)stop()}
$('play').onclick=()=>{
  if(interval){stop();return}
  if(done===n)done=0;
  $('play').textContent='Ⅱ 暂停';interval=setInterval(tick,680);tick();
};
$('step').onclick=()=>{stop();tick()};
$('reset').onclick=setup;
$('range').oninput=()=>{done=Number($('range').value);stop();draw()};
$('width').onchange=()=>{
  n=Number($('width').value);
  if([$('a'),$('b')].some(el=>el.valueAsNumber>=2**n))setCase(0);
  else setup();
};
$('a').oninput=$('b').oninput=setup;
all('[data-case]').forEach(b=>b.onclick=()=>setCase(Number(b.dataset.case)));
setup();
const opts=JSON.parse($('toolCommands').textContent);
all('[data-tool]').forEach(b=>b.onclick=()=>{
  all('[data-tool]').forEach(x=>x.classList.toggle('active',x===b));
  [$('terminal').textContent,$('commands').textContent]=opts[b.dataset.tool];
  $('read-commands').href='#run-'+b.dataset.tool;
});
document.querySelector('[data-tool=zig]').click();
initAssembly();
initStability();
initBitOps();
initPrecision();
initCircuits();
initIsa();
initPipeline();
initILP();
initPrediction();
initCorePanel('issue',false);
initCorePanel('cpu',true);
route();
