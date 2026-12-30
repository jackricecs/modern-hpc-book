'use strict';

function taggedExample(history){
  const rows=[2,4,8].map((bits,j)=>{
    const h=history&((1<<bits)-1),slot=(64^h)&3,tag=(16^(h>>2))&63;
    const stored=slot===2?[16,17,61][j]:null;
    return {bits,h,slot,tag,stored,counter:[3,-2,1][j],hit:stored===tag};
  });
  const hits=rows.filter(r=>r.hit).reverse().map(r=>[r.bits+' 位表',r.counter>=0?'T':'N']);
  hits.push(['基础表','N']);
  return {rows,provider:hits[0],alt:hits[1]||null};
}

function choiceCosts(p,miss,penalty,a,b){
  const extra=(1-p)*a+p*b;
  return {branch:1+p*a+(1-p)*b+miss*penalty,both:a+b+1,threshold:penalty?extra/penalty:null};
}

function initPrediction(){
  const flag=(guess,actual)=>guess===actual?guess:'<b class="invalid">'+guess+' ×</b>';
  function predict(){
    const stream=$('bpStream').value.toUpperCase(),seed=cpuVal('bpSeed');
    const valid=/^[TN]{1,24}$/.test(stream);
    $('bpStream').setAttribute('aria-invalid',!valid);
    for(const id of ['bpAt','bpPrev','bpNext','bpEnd'])$(id).disabled=!valid;
    if(!valid){
      for(const id of ['bpStates','bpRows','bpData','bpN'])cpuText(id,'');
      cpuText('bpWhy','只输入 1 至 24 个 T 或 N，不加空格。');return;
    }
    $('bpAt').max=stream.length;
    const n=Math.min(cpuVal('bpAt'),stream.length);
    const rows=predictTrace(stream,'pc',seed),seen=rows.slice(0,n);
    const state=seen.at(-1)?.after??seed;
    cpuText('bpN',n);
    $('bpPrev').disabled=n===0;
    $('bpNext').disabled=$('bpEnd').disabled=n===stream.length;
    $('bpStates').innerHTML=['0 强 N','1 弱 N','2 弱 T','3 强 T'].map((s,i)=>
      '<span class="'+(i===state?'chosen':'')+'">'+s+'</span>').join('');
    $('bpRows').innerHTML=seen.map((r,i)=>cpuRow([i+1,r.before,flag(r.guess,r.actual),r.actual,r.after,r.misses])).join('')||
      '<tr><td colspan="6">还没有观察到结果</td></tr>';
    cpuText('bpWhy','计数器为 '+state+'。'+(n===stream.length?'本串结束。':'第 '+(n+1)+' 次先猜 '+rows[n].guess+'，再揭开真实方向。'));
    const wrong=k=>predictTrace(stream.slice(0,n),k,seed).at(-1)?.misses??0;
    cpuStats('bpData',[['总猜 T 错',wrong('always')],['总猜 N 错',wrong('never')],['一位错',wrong('bit')],['两位错',wrong('pc')]]);
  }
  cpuControls(['bpStream','bpSeed','bpAt'],predict);
  $('bpPrev').onclick=()=>{$('bpAt').stepDown();predict()};
  $('bpNext').onclick=()=>{$('bpAt').stepUp();predict()};
  $('bpEnd').onclick=()=>{$('bpAt').value=$('bpAt').max;predict()};
  cpuPick('bpReset',{bpStream:'TTTNTTTN',bpSeed:1},()=>{$('bpAt').max=8;$('bpAt').value=4;predict()});
  for(const [id,s] of Object.entries({bpAlt:'TNTNTNTN',bpBlocks:'TTNNTTNN',bpAll:'NNNNNNNN'}))
    cpuPick(id,{bpStream:s},()=>{$('bpAt').max=8;$('bpAt').value=8;predict()});

  function compare(){
    const s=$('histStream').value,layout=$('histLayout').value;
    const pc=predictTrace(s,'pc',1,layout),g=predictTrace(s,'gshare',1,layout);
    const missed=pc.at(-1).misses,other=g.at(-1).misses;
    const slot=r=>r.slot+' / '+flag(r.guess,r.actual);
    $('histRows').innerHTML=g.map((r,i)=>cpuRow([i+1,'0x'+cpuHex(r.pc,3),cpuBits(r.old,2),slot(pc[i]),slot(r),r.actual,cpuBits(r.history,2)])).join('');
    cpuStats('histData',[['只看 PC 猜错',missed+' / 8'],['gshare 猜错',other+' / 8']]);
    const first=g.findIndex((r,i)=>r.guess!==pc[i].guess);
    cpuText('histWhy',first===-1?'本串两种预测方向始终一致。可换一组输入，比较训练过的槽。':
      '第一次猜得不同在第 '+(first+1)+' 次。PC 表的旧状态为 '+pc[first].before+'，异或表的旧状态为 '+g[first].before+'，实际为 '+g[first].actual+'。');
  }
  cpuControls(['histStream','histLayout'],compare);
  cpuPick('histReset',{histStream:'TNTNTNTN',histLayout:'single'},compare);

  let history=182;
  function tags(){
    const r=taggedExample(history);
    $('tagBits').innerHTML=Array.from(cpuBits(history,8),(b,i)=>'<button data-place="'+(7-i)+'" aria-pressed="'+(b==='1')+'" aria-label="翻转距最近方向 '+(7-i)+' 位的历史">'+b+'</button>').join('');
    $('tagRows').innerHTML=r.rows.map(t=>cpuRow([t.bits,cpuBits(t.h,t.bits),t.slot,t.tag,t.stored??'无效',t.stored===null?'—':t.counter,t.hit?'命中':'失配'])).join('');
    cpuStats('tagData',[['采用',r.provider.join(' · ')],['备选',r.alt?r.alt.join(' · '):'无']]);
    cpuText('tagWhy',r.rows.filter(t=>t.hit).length+' 张带标签的表命中。'+(r.alt?'最长匹配给出 '+r.provider[1]+'，忽略它会得到 '+r.alt[1]+'。':'全部失配，采用基础方向 N。'));
  }
  $('tagBits').onclick=e=>{
    const k=e.target.dataset.place;if(k===undefined)return;
    history^=1<<Number(k);tags();
    $('tagBits').querySelector('[data-place="'+k+'"]').focus({preventScroll:true});
  };
  $('tagFar').onclick=()=>{history^=128;tags()};
  $('tagShort').onclick=()=>{history=186;tags()};
  $('tagReset').onclick=()=>{history=182;tags()};tags();

  function select(){
    const p=cpuVal('selP'),m=cpuVal('selM'),penalty=cpuVal('selPenalty');
    const [a,b]=({equal:[3,3],ready:[0,0],rare:[20,1]})[$('selWork').value];
    const r=choiceCosts(p/100,m/100,penalty,a,b);
    cpuText('selPv',p);cpuText('selMv',m);cpuText('selCost',penalty);
    cpuStats('selData',[['有跳转',r.branch.toFixed(2)+' 拍'],['两边都算',r.both.toFixed(2)+' 拍'],
      ['临界误预测率',penalty?(r.threshold*100).toFixed(2)+'%':'无关']]);
    const d=r.branch-r.both;
    cpuText('selWhy',(Math.abs(d)<1e-9?'两种用时相同。':(d>0?'两边都算':'有跳转')+'少用 '+Math.abs(d).toFixed(2)+' 拍。')+
      (penalty===0?'误预测没有额外成本，不能再用 P 作分母。':r.threshold>1?'临界值超过 100%，在可选范围内无法打平。':'固定路径工作量，改变预测错误率即可跨过或到达临界点。'));
  }
  cpuControls(['selWork','selP','selM','selPenalty'],select);
  cpuPick('selReset',{selWork:'equal',selP:50,selM:25,selPenalty:12},select);
}
