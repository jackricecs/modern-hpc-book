'use strict';
// A move of one unit in the slider is half an integer.
function roundCounter(offset, negative, mode){
  const base=2**24, magnitude=base+offset, sign=negative?-1:1;
  const step=offset<0?1:2;
  const lo=Math.floor(magnitude/step)*step;
  const r=magnitude-lo, tie=2*r===step;
  const up=mode==='nearest' ? 2*r>step || (tie && (lo/step)%2===1)
    : r!==0 && mode===(negative?'down':'up');
  const result=lo+(up?step:0);
  return {input:sign*magnitude,result:sign*result,position:result-base,
    reason:r===0?'恰好可表示':mode!=='nearest'?'按指定方向舍入':tie?'恰在中点，保留最低位为 0 的一端':'取距离较近的一端'};
}

const floatView=new DataView(new ArrayBuffer(4));
function floatWord(x){
  floatView.setFloat32(0,x);
  return floatView.getUint32(0);
}
function unpack(w){
  const s=w>>>31,E=(w>>>23)&255,f=w&0x7fffff;
  const kind=E===255?(f?'NaN':'无穷大'):E?'规格化数':f?'次正规数':'零';
  const m=E?2**23+f:f,k=E?E-150:-149;
  const magnitude=E===255?(f?NaN:Infinity):m*2**k;
  return {s,E,f,kind,m,k,value:s?-magnitude:magnitude};
}
function adjacent(w,dir){
  const {value}=unpack(w);
  if(Number.isNaN(value)||value===dir*Infinity)return null;
  if(value===0)return dir>0?1:0x80000001;
  return w+(value>0?dir:-dir);
}

function initFloats(){
  const offset=$('offset'),negative=$('negate'),mode=$('roundMode');
  const position=v=>((v+2)/8*100)+'%';
  function renderRound(){
    const x=Number(offset.value);
    const t=roundCounter(x,negative.checked,mode.value);
    $('roundInput').textContent=t.input;
    $('roundPoint').style.left=position(x);
    all('#numberLine [data-x]').forEach(b=>{
      b.classList.toggle('chosen',Number(b.dataset.x)===t.position);
    });
    $('roundExplanation').textContent=t.reason+'。结果 '+t.result+'，误差（结果 − 输入）为 '+(t.result-t.input)+'。';
  }
  offset.oninput=negative.onchange=mode.onchange=renderRound;
  $('roundReset').onclick=()=>{offset.value=1;negative.checked=false;mode.value='nearest';renderRound()};
  renderRound();

  let word;
  const hex=$('fpHex'),decimal=$('fpDecimal'),bits=$('fpBits');
  const fmt=x=>Object.is(x,-0)?'-0':String(x);
  const groups=[['符号',31,31],['指数',30,23],['小数',22,0]];
  for(const [name,high,low] of groups){
    const row=document.createElement('div');
    const title=document.createElement('b');
    title.textContent=name;
    row.append(title);
    for(let i=high;i>=low;--i){
      const button=document.createElement('button');
      button.dataset.index=i;
      button.setAttribute('aria-label',name+' · 翻转第 '+i+' 位');
      button.onclick=()=>render((word^(1<<i))>>>0);
      row.append(button);
    }
    bits.append(row);
  }
  function render(w,source){
    word=w;
    const t=unpack(w);
    hex.value=w.toString(16).padStart(8,'0').toUpperCase();
    decimal.value=source??fmt(t.value);
    $('fpMessage').textContent='';
    all('button',bits).forEach(b=>{
      const bit=(w>>>Number(b.dataset.index))&1;
      b.textContent=bit;
      b.setAttribute('aria-pressed',!!bit);
    });
    $('fpFields').textContent='s = '+t.s+'　E = '+t.E+'　F = '+t.f;
    $('fpValue').textContent=t.kind+'　'+fmt(t.value);
    $('fpFormula').textContent=t.E===255?(t.f?'F 非零，原始位串保留在十六进制栏。':'F 为零，符号决定方向。')
      : (t.s?'−':'')+t.m+' × 2^('+t.k+')';
    for(const [id,dir] of [['previousFloat',-1],['nextFloat',1]]){
      const neighbor=adjacent(w,dir);
      $(id).disabled=neighbor===null;
      $(id).onclick=()=>render(neighbor);
      const gap=neighbor===null?NaN:Math.abs(unpack(neighbor).value-t.value);
      $(id+'Gap').textContent=Number.isFinite(gap)?'2^('+Math.log2(gap)+')':'—';
    }
  }
  $('hexForm').onsubmit=e=>{
    e.preventDefault();
    const text=hex.value.trim();
    if(!/^[\da-f]{8}$/i.test(text))$('fpMessage').textContent='请输入 8 位十六进制数字，省略 0x。';
    else render(parseInt(text,16));
  };
  $('decimalForm').onsubmit=e=>{
    e.preventDefault();
    const text=decimal.value.trim();
    if(!/^(?:[+-]?(?:(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|Infinity)|NaN)$/i.test(text))
      $('fpMessage').textContent='请输入十进制数、Infinity、-Infinity 或 NaN。';
    else render(floatWord(Number(text.replace(/infinity/i,'Infinity'))),text);
  };
  all('[data-word]').forEach(b=>b.onclick=()=>render(parseInt(b.dataset.word,16)));
  render(0x3f800000);
}
initFloats();
