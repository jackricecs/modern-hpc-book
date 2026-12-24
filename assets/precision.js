'use strict';
// Finite inputs. Exponent range, explicit fraction width, largest finite magnitude.
// FP8/FP4 use finite saturation; the other grids overflow to infinity.
const lpFormats={
  FP16:[-14,10,65504], BF16:[-126,7,255*2**120], TF32:[-126,10,2047*2**117],
  E4M3:[-6,3,448,true], E5M2:[-14,2,57344,true], E2M1:[0,1,6,true]
};
const lpView=new DataView(new ArrayBuffer(8));
function lpExponent(x){
  lpView.setFloat64(0,x);
  return ((lpView.getUint32(0)>>>20)&2047)-1023;
}
function lpEven(x){
  const n=Math.floor(x),f=x-n;
  return (f>0.5||(f===0.5&&n%2!==0))?n+1:n;
}
function lpRound(x,format){
  if(format==='FP64'||!Number.isFinite(x)||x===0)return x;
  if(format==='FP32')return Math.fround(x);
  const [min,m,max,sat]=lpFormats[format],a=Math.abs(x);
  const step=2**(Math.max(min,lpExponent(a))-m);
  const v=lpEven(a/step)*step;
  return Math.sign(x)*(v>max?(sat?max:Infinity):v);
}
function lpDecode(code,format){
  const [emin,m]=lpFormats[format],s=format==='E2M1'?8:128;
  const sign=code&s?-1:1,E=(code&(s-1))>>m,f=code&((1<<m)-1);
  let kind=E?'规格化数':f?'次正规数':'零';
  let value=sign*(E?1+f/2**m:f/2**m)*2**(emin+Math.max(0,E-1));
  if(format==='E4M3'&&E===15&&f===7){kind='NaN';value=NaN}
  if(format==='E5M2'&&E===31){kind=f?'NaN':'无穷大';value=f?NaN:sign*Infinity}
  return {sign,E,f,m,kind,value};
}
function lpWeights(format,power,n){
  const delta=2**(-power),rows=[{d:1,m:1,c:1}];
  for(let i=1;i<=n;i++){
    const prev=rows.at(-1),m=Math.fround(prev.m-delta);
    rows.push({d:lpRound(prev.d-delta,format),m,c:lpRound(m,format)});
  }
  return rows;
}
function lpAffine(x,bits,z,s){
  const limit=2**(bits-1),r=lpEven(x/s)+z;
  const q=Math.max(-limit,Math.min(limit-1,r));
  return {q,y:s*(q-z),clipped:r!==q};
}
function lpDot(mode,f,p){
  const a=mode==='input'?[1+2**(-p),-1]:[1,2**(-p),-1];
  let wide=0,narrow=0;
  return a.map(x=>{
    const q=lpRound(x,f);
    wide=Math.fround(wide+q);
    narrow=lpRound(narrow+q,f==='TF32'?'FP16':f);
    return {x,q,wide,narrow};
  });
}
const lpModes=[
  ['FP16',64,16,0],['E4M3',64,8,0],['E5M2',64,8,0],['E2M1',64,4,0],
  ['FP4 / 64',64,4,32],['INT4 / 32',32,4,32],['MXFP4',32,4,8],['NVFP4',16,4,8]
];
function lpSample(peak=32,index=0){
  const base=[-1,-.75,-.5,-.25,.25,.5,.75,1];
  return Array.from({length:64},(_,i)=>i===index?peak:base[i%8]);
}
function lpSimulation(xs,[name,size,bits,meta]){
  const nv=name==='NVFP4',mx=name==='MXFP4',integer=name==='INT4 / 32';
  const peak=Math.max(...xs.map(Math.abs));
  const g=nv&&peak?Math.fround(peak/(448*6)):1;
  let lost=0,sse=0,worst=0,over=0;
  const rows=[];
  for(let i=0;i<xs.length;i+=size){
    const a=Math.max(...xs.slice(i,i+size).map(Math.abs));
    let scale=1;
    if(mx&&a)scale=2**Math.max(-127,lpExponent(a)-2);
    if(nv)scale=lpRound(a/(6*g),'E4M3')*g;
    if(meta&&!nv&&!mx&&a)scale=Math.fround(a/(integer?7:6));
    for(const x of xs.slice(i,i+size)){
      const u=scale?x/scale:0;
      const q=integer?Math.min(7,Math.max(-7,lpEven(u))):lpRound(u,meta?'E2M1':name);
      const y=scale*q,err=y-x,abs=Math.abs(err);
      if(x!==0&&y===0)lost++;
      if(!Number.isFinite(y))over++;
      sse+=err*err;worst=Math.max(worst,abs);
      rows.push({x,block:i/size,peak:a,scale,u,q,y,err});
    }
  }
  return {name,size,g,rows,lost,worst,over,rmse:Math.sqrt(sse/xs.length),
    bytes:(bits*xs.length+meta*xs.length/size+(nv?32:0))/8};
}

function initPrecision(){
  const fmt=x=>Object.is(x,-0)?'−0':x===Infinity?'∞':x===-Infinity?'−∞':
    !Number.isFinite(x)?'NaN':String(Number(x.toPrecision(9)));
  const tiles=items=>items.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('');
  const set=(id,v)=>{$(id).value=v};
  function weights(){
    const f=$('wtFormat').value,p=+$('wtExp').value,n=+$('wtCount').value;
    $('wtPower').textContent=p;$('wtSteps').textContent=n;
    const rows=lpWeights(f,p,32),last=rows[n];
    $('wtData').innerHTML=tiles([['直接写回',fmt(last.d)],['FP32 主权重',fmt(last.m)],['低精度副本',fmt(last.c)]]);
    const X=i=>68+11.75*i,low=Math.min(...rows.flatMap(r=>[r.c,r.d,r.m]));
    const Y=v=>16+122*(1-v)/(1-low);
    const paths=['m','c','d'].map(k=>{
      const points=rows.map((r,i)=>(k==='c'&&i?X(i)+','+Y(rows[i-1][k])+' ':'')+X(i)+','+Y(r[k])).join(' ');
      return '<g class="wt-'+k+'"><polyline points="'+points+'"/><circle r="4" cx="'+X(n)+'" cy="'+Y(last[k])+'"/></g>';
    }).join('');
    $('wtGraph').innerHTML='<path class="wt-axis" d="M68 16V138H444 M'+X(n)+' 8V143"/><text x="31" y="20">1</text><text x="31" y="142">'+low.toFixed(4)+'</text>'+paths+
      [0,8,16,24,32].map(i=>'<text x="'+X(i)+'" y="158">'+i+'</text>').join('');
    const change=rows.findIndex(r=>r.c!==1);
    $('wtWhy').textContent='每步减去 '+fmt(2**(-p))+'。'+(last.d===1&&n?'直接写回仍为 1。':'')+
      (change<0?'32 步内副本都未改变。':'副本在第 '+change+' 步首次改变。')+' 纵轴从 '+fmt(low)+' 到 1。';
  }
  $('wtFormat').onchange=$('wtExp').oninput=$('wtCount').oninput=weights;
  $('wtReset').onclick=()=>{set('wtFormat','BF16');set('wtExp',12);set('wtCount',16);weights()};
  weights();

  function compare(){
    const raw=$('lpInput').value.trim(),x=Number(raw);
    const ok=raw!==''&&Number.isFinite(x);
    $('lpNote').textContent=ok?'以浏览器读入的 binary64 为参考。表中数值最多显示九位有效数字，误差在显示前计算。':'请输入有限十进制数，例如 1.003 或 1e-8。';
    $('lpCompare').innerHTML=ok?['FP64','FP32','FP16','BF16','E4M3','E5M2','E2M1'].map(f=>{
      const y=lpRound(x,f);
      const reason=!Number.isFinite(y)?'溢出':x===y?'精确':y===0?'归零':
        lpFormats[f]?.[3]&&Math.abs(x)>lpFormats[f][2]?'超范围限幅':'舍入';
      return '<tr><td>'+f+'</td><td>'+fmt(y)+'</td><td>'+fmt(Math.abs(x-y))+'</td><td>'+reason+'</td></tr>';
    }).join(''):'';
  }
  $('lpInput').oninput=compare;
  for(const b of all('[data-lp]'))b.onclick=()=>{set('lpInput',b.dataset.lp);compare()};
  compare();

  function loss(){
    const e=+$('lossExp').value,S=2**e;
    $('lossPower').textContent=e;
    const small=2**-27,large=+$('lossPeak').value;
    const [a,b]=[small,large].map(x=>lpRound(x*S,'FP16'));
    $('lossData').innerHTML=tiles([['小梯度 × S 后存入',fmt(a)],['还原的小梯度',fmt(a/S)],['大梯度 × S 后存入',fmt(b)]]);
    $('lossWhy').textContent=(a===0?'小梯度仍为零。':'小梯度已保留。')+(Number.isFinite(b)?'大梯度有限。':'大梯度溢出，这一批不能直接更新。')+
      (large===8192?' 本组不存在同时满足两端的二次幂缩放。':' 同时保留两端需要 k 在 3 到 7 之间。');
  }
  $('lossExp').oninput=$('lossPeak').onchange=loss;
  $('lossReset').onclick=()=>{set('lossExp',0);set('lossPeak',256);loss()};loss();

  function dot(){
    const p=+$('dotExp').value,f=$('dotFormat').value;
    const rows=lpDot($('dotCase').value,f,p),end=rows.at(-1);
    $('dotPower').textContent=p;$('dotHead').textContent=(f==='TF32'?'FP16':f)+' 累加';
    $('dotSteps').innerHTML=rows.map(r=>'<tr>'+[r.x,r.q,r.wide,r.narrow].map(x=>'<td>'+fmt(x)+'</td>').join('')+'</tr>').join('');
    $('dotWhy').textContent='精确点积为 '+fmt(2**-p)+'。'+(end.wide===0?'乘法输入已经丢掉微小差异，FP32 累加也无法恢复。':end.narrow===0?'输入差异保住了，低精度累加时小项被舍掉。':'两条路径都保留了差异。');
  }
  $('dotCase').onchange=$('dotFormat').onchange=$('dotExp').oninput=dot;
  $('dotReset').onclick=()=>{set('dotCase','input');set('dotFormat','TF32');set('dotExp',12);dot()};dot();

  let code=126;
  function tiny(){
    const f=$('tinyFormat').value,{sign,E,m,kind,value}=lpDecode(code,f);
    const width=f==='E2M1'?4:8;
    for(let i=0;i<8;i++){
      const b=$('tiny'+i);
      b.hidden=i>=width;
      b.className=i===width-1?'sign':i>=m?'exp':'frac';
      b.innerHTML='<small>'+(i===width-1?'符号':i>=m?'指数':'小数')+'</small><b>'+((code>>i)&1)+'</b>';
      b.setAttribute('aria-pressed',String(!!(code&(1<<i))));
    }
    $('tinyData').innerHTML=tiles([['编码','0x'+code.toString(16).toUpperCase().padStart(width/4,'0')],['类别',kind],['解码结果',fmt(value)]]);
    const frac=code&((1<<m)-1);
    $('tinyWhy').textContent=Number.isFinite(value)?(sign<0?'−':'')+'('+(E?1:0)+' + '+frac+'/'+2**m+') × 2 的 '+(lpFormats[f][0]+Math.max(E-1,0))+' 次方。':'这个编码留给特殊值，不能代入普通数公式。';
  }
  for(let i=7;i>=0;i--){
    const b=document.createElement('button');b.id='tiny'+i;
    b.setAttribute('aria-label','翻转第 '+i+' 位');b.onclick=()=>{code^=1<<i;tiny()};
    $('tinyBits').append(b);
  }
  $('tinyFormat').onchange=()=>{code=($('tinyFormat').value==='E2M1'?15:255)&code;tiny()};
  $('tinyMax').onclick=()=>{code=({E4M3:126,E5M2:123,E2M1:7})[$('tinyFormat').value];tiny()};
  $('tinyMin').onclick=()=>{code=1;tiny()};
  $('tinyReset').onclick=()=>{set('tinyFormat','E4M3');code=126;tiny()};tiny();

  function affine(){
    const bits=+$('intWidth').value,z=+$('intZero').value,s=2**(+$('intStep').value);
    $('intZ').textContent=z;$('intS').textContent=s;
    const qX=lpAffine(1.25,bits,z,s),q0=lpAffine(0,bits,z,s);
    const pad=$('intPad').value==='correct'?q0.q:0;
    const y=(pad-z)*s;
    $('intData').innerHTML=tiles([['中心编码',qX.q],['填充编码',pad],['填充还原值',fmt(y)],['卷积输出',fmt(qX.y+2*y)]]);
    const L=2**(bits-1);
    $('intWhy').textContent='可还原范围 ['+(-L-z)*s+', '+(L-1-z)*s+']。中心还原值 '+qX.y+(qX.clipped?'，已截断。':'。')+'两个填充位置合计引入 '+fmt(2*y)+' 的偏差。';
  }
  $('intWidth').onchange=$('intPad').onchange=$('intZero').oninput=$('intStep').oninput=affine;
  $('intReset').onclick=()=>{set('intWidth',4);set('intZero',-3);set('intStep',-2);set('intPad','bad');affine()};affine();

  let xs=lpSample(),selected=6,at=1,sims=[];
  const metric=x=>!Number.isFinite(x)?fmt(x):'<span class="lp-full">'+fmt(x)+'</span><span class="lp-short">'+Number(x.toPrecision(4))+'</span>';
  function inspect(){
    const sim=sims[selected],r=sim.rows[at];
    $('microIndex').textContent=at;
    set('microValue',xs[at]);
    $('microWarning').textContent='';
    $('microRead').innerHTML=tiles([['块峰值',fmt(r.peak)],['有效尺度',fmt(r.scale)],['量化值',fmt(r.q)],['还原值',fmt(r.y)]]);
    $('microWhy').textContent=sim.name+' · 块 '+r.block+'，元素 '+at+'。'+(r.scale?'原值除以尺度得到 '+fmt(r.u)+'。':'块尺度为零，整块还原为零。')+'还原值减原值为 '+fmt(r.err)+'。本方案的 RMSE 为 '+fmt(sim.rmse)+'，最大绝对误差为 '+fmt(sim.worst)+'。'+
      (sim.name==='NVFP4'?'全局尺度为 '+fmt(sim.g)+'，块尺度为 '+fmt(r.scale/sim.g)+'。':'');
    const vote=w=>{
      const score=128*w;
      return '128 × '+fmt(w)+' = '+fmt(score)+' 分，'+(score>100?'选“茶”':score<100?'选“水”':'两词同分');
    };
    $('microVote').textContent=sim.over?'这行权重出现了溢出，无法可靠比较分数。':
      '只看下标 '+at+' 时，“水”固定得 100 分。\n压缩前“茶”得 '+vote(r.x)+'。\n压缩后“茶”得 '+vote(r.y)+'。';
    for(const [i,b] of all('#microCells button').entries())b.setAttribute('aria-pressed',String(i===at));
  }
  function display(){
    const sim=sims[selected];
    for(const [i,b] of all('#microTable button').entries())b.setAttribute('aria-pressed',String(i===selected));
    $('microLabel').textContent=sim.name+' · '+(lpModes[selected][3]?'每块 '+sim.size+' 项':'直接转换');
    $('microCells').innerHTML=sim.rows.map((r,i)=>{
      const cls=!Number.isFinite(r.y)?'over':r.x&&r.y===0?'lost':r.err?'changed':'exact';
      const desc={lost:'归零',over:'溢出',changed:'有偏差',exact:'精确'}[cls];
      return '<button class="'+cls+(i%sim.size===0?' start':'')+'" aria-label="元素 '+i+'，'+desc+'，从 '+fmt(r.x)+' 到 '+fmt(r.y)+'">'+i+'</button>';
    }).join('');
    all('#microCells button').forEach((b,i)=>b.onclick=()=>{at=i;inspect()});
    inspect();
  }
  function simulate(){
    sims=lpModes.map(mode=>lpSimulation(xs,mode));
    $('microTable').innerHTML=sims.map((s,i)=>'<tr><td><button>'+s.name+'</button></td><td>'+s.bytes+'</td><td>'+s.lost+'</td><td>'+metric(s.rmse)+'</td><td>'+metric(s.worst)+'</td></tr>').join('');
    all('#microTable button').forEach((b,i)=>b.onclick=()=>{selected=i;display()});
    display();
  }
  function sample(){
    const p=+$('microPeak').value,i=+$('microPos').value;
    xs=lpSample(2**p,i);at=i===7?0:7;
    $('microA').textContent=2**p;$('microI').textContent=i;
    $('microEdit').textContent='使用八个数循环的样本。';
    simulate();
  }
  $('microPeak').oninput=$('microPos').oninput=sample;
  $('microReset').onclick=()=>{set('microPeak',5);set('microPos',0);selected=6;sample()};
  $('microApply').onclick=()=>{
    const raw=$('microValue').value.trim(),v=Number(raw);
    if(!raw||!Number.isFinite(v)||Math.abs(v)>1e6||(v!==0&&Math.abs(v)<1e-12)){
      $('microWarning').textContent='请输入 0，或绝对值在 1e−12 到 1e6 之间的有限数。';return;
    }
    xs[at]=Math.fround(v);$('microEdit').textContent='已手动改值。移动上方滑块会重建样本。';simulate();
  };
  $('microValue').onkeydown=e=>{if(e.key==='Enter')$('microApply').click()};
  $('microSave').onclick=()=>{
    const rows=['format,index,block,x,scale,scaled,quantized,restored,error'];
    for(const s of sims)s.rows.forEach((r,i)=>rows.push([s.name,i,r.block,r.x,r.scale,r.u,r.q,r.y,r.err].join(',')));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([rows.join('\n')+'\n'],{type:'text/csv'}));
    link.download='precision-64.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  sample();
}
