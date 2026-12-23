'use strict';
// Only the single-precision paths round after every elementary operation.
function compensationTrace(xs){
  const f=Math.fround;
  let s=0,c=0,exact=0;
  return xs.map(x=>{
    const old=s,previous=c;
    const y=f(x-c);
    s=f(old+y);
    const z=f(s-old);
    c=f(z-y);
    exact+=x;
    return {x,old,previous,y,s,z,c,exact};
  });
}
function fourTerms(e,order){
  const a=2**e,f=Math.fround;
  const xs={mixed:[a,1,-a,1],cancel:[a,-a,1,1],small:[1,1,a,-a]}[order];
  const raw=[xs[0]+xs[1],xs[2]+xs[3]],pair=raw.map(f);
  const serial=xs.reduce((s,x)=>f(s+x),0);
  return {a,xs,raw,pair,tree:f(pair[0]+pair[1]),serial,kahan:compensationTrace(xs).at(-1).s};
}
function pathGap(k){
  const h=2**(-k),q=h*h,f=Math.fround;
  const square=f(1+q),r=f(Math.sqrt(square));
  const reference=q/(Math.sqrt(1+q)+1),direct=f(r-1),stable=f(q/f(r+1));
  return {q,square,r,reference,direct,stable,errors:[direct,stable].map(v=>Math.abs(v-reference)/reference)};
}
function varianceDemo(exp,bits){
  const m=10**exp,values=[-2,2,-1,1].map(d=>bits===32?Math.fround(m+d):m+d);
  let sum=0,squares=0,mean=0,m2=0,n=0;
  for(const x of values){
    sum+=x;squares+=x*x;
    const d=x-mean;
    mean+=d/++n;
    m2+=d*(x-mean);
  }
  const shifted=values.map(x=>x-values[0]);
  const center=shifted.reduce((s,x)=>s+x,0)/n;
  const twoPass=shifted.reduce((s,x)=>s+(x-center)**2,0)/n;
  return {offsets:values.map(x=>x-m),raw:squares/n-(sum/n)**2,online:m2/n,twoPass};
}
// Reuse occupied levels between UI batches. Batch size never changes the reduction tree.
function repeatedSum(value){
  const f=Math.fround,x=f(value),slot=new Float32Array(32);
  let count=0,serial=0,kahan=0,c=0,wide=0;
  return function advance(amount){
    const end=count+amount;
    for(;count<end;count++){
      serial=f(serial+x);
      const y=f(x-c),t=f(kahan+y);
      c=f(f(t-kahan)-y);
      kahan=t;
      wide+=x;
      let block=x,level=0;
      for(let bits=count;bits&1;bits>>>=1)block=f(slot[level++]+block);
      slot[level]=block;
    }
    let pair=0,level=0;
    for(let bits=count;bits;bits>>>=1,level++)if(bits&1)pair=f(slot[level]+pair);
    const ideal=value===1?count:count/10;
    return {count,serial,pair,kahan,wide,stored:x*count,ideal};
  };
}
function initStability(){
  const fmt=x=>Number.isInteger(x)?String(x):String(Number(x.toPrecision(10)));
  const sci=x=>x===0?'0':x.toExponential(3);
  const tiles=items=>items.map(([label,value])=>'<div><small>'+label+'</small><b>'+value+'</b></div>').join('');
  function order(){
    const e=Number($('orderExp').value);
    const {a,xs,raw,pair,tree,serial,kahan}=fourTerms(e,$('sumOrder').value);
    $('orderPower').textContent=e;
    const leaves=xs.map(x=>x===a?'A':x===-a?'−A':'1');
    $('sumTree').innerHTML='<small>A = '+a+'　·　两两相加，橙色标出发生舍入的节点</small><div class="tree-level">'+
      pair.map((v,i)=>'<div><div class="tree-leaves"><b>'+leaves[2*i]+'</b> + <b>'+leaves[2*i+1]+'</b></div>'+
        '<div class="tree-sum'+(v===raw[i]?'':' rounded')+'">'+v+'<small>'+(v===raw[i]?'精确':'舍入前 '+raw[i])+'</small></div></div>').join('')+
      '</div><div class="tree-root'+(tree===pair[0]+pair[1]?'':' rounded')+'">配对和　'+tree+'</div>';
    $('orderResults').innerHTML=tiles([['串行',serial],['配对',tree],['Kahan',kahan],['精确和',2]]);
    const steps=[];
    xs.reduce((s,x)=>{const t=Math.fround(s+x);steps.push(t);return t},0);
    $('orderWhy').textContent='串行部分和　'+steps.join(' → ')+'。配对结果的绝对误差为 '+Math.abs(tree-2)+'，本组输入的求和条件数是 '+(a+1)+'。';
  }
  $('sumOrder').onchange=$('orderExp').oninput=order;
  $('orderReset').onclick=()=>{$('sumOrder').value='mixed';$('orderExp').value=25;order()};
  order();

  const points=Array.from({length:24},(_,i)=>pathGap(i+1));
  function gap(){
    const k=Number($('gapExp').value),data=points[k-1];
    $('gapPower').textContent=k;
    const px=i=>58+20*i,py=v=>18-9.3*Math.log10(Math.max(v,1e-16));
    let svg='';
    for(const t of [0,4,8,12,16]){
      const y=py(10**(-t));
      svg+='<path d="M58 '+y+'H518" stroke="var(--line)"/><text x="48" y="'+(y+5)+'" text-anchor="end">'+(t?'1e−'+t:'1')+'</text>';
    }
    for(const i of [1,4,8,12,16,20,24])svg+='<text x="'+px(i-1)+'" y="190" text-anchor="middle">'+i+'</text>';
    svg+='<path d="M'+px(k-1)+' 10V173" stroke="var(--soft)" stroke-dasharray="3 4"/>';
    ['var(--rust)','var(--accent)'].forEach((color,j)=>{
      const coords=points.map((p,i)=>px(i)+','+py(p.errors[j]));
      svg+='<polyline fill="none" stroke="'+color+'" stroke-width="2.6" points="'+coords.join(' ')+'"/>'+
        '<circle cx="'+px(k-1)+'" cy="'+py(data.errors[j])+'" r="5" fill="'+color+'" stroke="var(--paper)" stroke-width="2"/>';
    });
    $('gapChart').innerHTML=svg;
    $('gapValues').innerHTML=tiles([['直接相减',sci(data.direct)],['有理化',sci(data.stable)],['双精度参考',sci(data.reference)]]);
    const why=data.square===1?'加法已经把 1 + h² 舍回 1。':data.r===1?'加法保留了增量，开平方时却舍回 1。':'半径舍入后仍大于 1。';
    $('gapWhy').textContent=why+'直接相减的相对误差为 '+sci(data.errors[0])+'，有理化为 '+sci(data.errors[1])+'。';
  }
  $('gapExp').oninput=gap;
  $('gapReset').onclick=()=>{$('gapExp').value=12;gap()};
  gap();

  let pos=1;
  function comp(){
    const key=$('compCase').value,a=key==='miss'?2**25:2**24;
    const xs=key==='ones'?[a,1,1,1,1]:[a,1,-a,1];
    const {x,old,previous,y,s,z,c,exact}=compensationTrace(xs)[pos];
    $('compChips').innerHTML=xs.map((v,i)=>'<span'+(i===pos?' class="active"':'')+'>'+v+'</span>').join('');
    $('compTrace').innerHTML=[
      ['校正输入 y',x+' − ('+previous+')',y],
      ['新的主和 s',old+' + ('+y+')',s],
      ['实际增量 z',s+' − ('+old+')',z],
      ['本轮补偿 c',z+' − ('+y+')',c]
    ].map(([label,formula,v])=>'<div><small>'+label+'</small><code>'+formula+'</code><b>→ '+v+'</b></div>').join('');
    const why=y!==x-previous?'校正输入本身发生了舍入。':c<0?'本轮少加了 '+(-c)+'，下一轮尝试补上。':c>0?'本轮多加了 '+c+'，下一轮会减去它。':previous?'上一轮的补偿已经用于本次输入。':'本次补偿为零。';
    $('compWhy').textContent=why+'精确前缀和为 '+exact+'，当前主和偏差为 '+(s-exact)+'。';
    $('compCount').textContent=(pos+1)+' / '+xs.length;
    $('compPrev').disabled=pos===0;$('compNext').disabled=pos===xs.length-1;
  }
  $('compCase').onchange=()=>{pos=0;comp()};
  $('compPrev').onclick=()=>{pos--;comp()};
  $('compNext').onclick=()=>{pos++;comp()};
  $('compReset').onclick=()=>{pos=0;comp()};
  comp();

  function noise(){
    const e=Number($('noiseExp').value);
    $('noisePower').textContent=e;
    const {offsets,raw,online,twoPass}=varianceDemo(e,Number($('noiseType').value));
    $('noiseSamples').innerHTML=offsets.map(d=>'<span>'+(d>0?'+':'')+d+'</span>').join('');
    $('noiseValues').innerHTML=tiles([['原点矩相减',fmt(raw)],['平移后两遍',fmt(twoPass)],['Welford',fmt(online)]]);
    $('noiseWhy').textContent=twoPass!==2.5?'输入在存储时就丢失了波动。即使使用双精度运算，也只能统计读回来的数。':
      raw!==2.5?'四个偏移仍在。大数平方和均值平方的舍入使原点矩方法失准。':'这组输入下原点矩仍能给出正确结果。试着提高基线，比较三列的变化。';
  }
  $('noiseExp').oninput=$('noiseType').onchange=noise;
  $('noiseReset').onclick=()=>{$('noiseExp').value=9;$('noiseType').value=64;noise()};
  noise();

  let timer=null,state,advance;
  const methods=[['serial','串行'],['pair','配对'],['kahan','Kahan'],['wide','双精度']];
  function present(){
    const {count,stored,ideal}=state,n=Number($('repeatSize').value);
    $('repeatProgress').max=n;$('repeatProgress').value=count;
    $('repeatCount').textContent=count.toLocaleString('en-US')+' / '+n.toLocaleString('en-US');
    $('repeatBars').innerHTML=methods.map(([key,label])=>{
      const v=state[key],err=v-stored;
      return '<div><span>'+label+'</span><b>'+(count?v:'—')+'</b><small>'+(count?'差值 '+fmt(err):'')+'</small>'+
        '<i><em style="width:'+(count?Math.min(100,v/stored*100):0)+'%"></em></i></div>';
    }).join('');
    $('repeatNote').textContent=count?'原始目标 '+ideal+'，已存输入之和 '+stored+'。'+(count===n?'计算完成。':timer===null?'已暂停。':'计算中。'):'先预测哪条路径会停在某个刻度上，再开始计算。';
    $('repeatRun').textContent=count===n?'重新计算':timer!==null?'暂停':count?'继续':'开始计算';
  }
  function reset(){
    clearTimeout(timer);timer=null;
    advance=repeatedSum(Number($('repeatValue').value));
    state=advance(0);present();
  }
  function tick(){
    const n=Number($('repeatSize').value);
    state=advance(Math.min(500000,n-state.count));
    timer=state.count===n?null:setTimeout(tick,0);
    present();
  }
  $('repeatRun').onclick=()=>{
    if(timer!==null){clearTimeout(timer);timer=null;present();return}
    if(state.count===Number($('repeatSize').value))reset();
    tick();
  };
  $('repeatReset').onclick=$('repeatValue').onchange=$('repeatSize').onchange=reset;
  reset();
}
