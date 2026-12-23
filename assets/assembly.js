'use strict';
// Each frame shows the state after one instruction. Labels and directives do not run.
const asmHex=(n,digits=2)=>n.toString(16).toUpperCase().padStart(digits,'0');
const asmAddr=n=>'0x'+asmHex(n,4);
function pixelFrames(i){
  const bytes=[0xF0,0xAC,0x20,0xFF,0x14,0x3C,0xE6,0xFF],base=i*4;
  const frames=[],regs={RCX:'0x1000',RDX:i,AL:'—',R8B:'—'};
  function step(line,note,at){
    frames.push({line,note,at,bytes:bytes.slice(),regs:{...regs},base});
  }
  step(0,'从 BGRA 输入开始。色块显示同一片内存被当成 RGBA 时的颜色。先预测哪两个字节会换位。');
  regs.AL=asmHex(bytes[base]);
  step(5,'读取 '+asmAddr(0x1000+base)+' 处的 '+regs.AL+'，暂存在 AL。内存还没变。',base);
  regs.R8B=asmHex(bytes[base+2]);
  step(6,'地址再加 2，读到 '+regs.R8B+'。现在两个旧值都在寄存器里。',base+2);
  bytes[base]=bytes[base+2];
  step(7,'把 R8B 写入第一格。两个颜色通道暂时相同，AL 还保存着第一格原来的值。',base);
  bytes[base+2]=parseInt(regs.AL,16);
  step(8,'把 AL 写到第三格。红蓝交换完成，绿色和透明度没动。',base+2);
  step(9,'返回调用者。只有选中的像素改变了。可以回退一步一步核对每次写入。');
  return frames;
}
function scanFrames(bytes){
  const frames=[],n=bytes.length,regs={RAX:'—',RDX:n,CF:'—',ZF:'—'};
  let i=0;
  function step(line,note,at){
    frames.push({line,note,at,bytes,regs:{...regs}});
  }
  step(0,'格子上方是从 0 开始的字节偏移。灰色的 END 表示边界，不能读取。');
  regs.RAX=0;regs.CF=0;regs.ZF=1;
  step(5,'EAX 与自身异或，整个 RAX 变成 0。从第一个字节开始。');
  while(true){
    regs.CF=+(i<n);regs.ZF=+(i===n);
    step(7,'先比较下标 '+i+' 和长度 '+n+'。'+(i<n?'相减要借位，CF = 1。':'已到末尾，CF = 0。'));
    step(8,regs.CF?'CF 为 1，JAE 不跳。下一步可以读内存。':'CF 为 0，JAE 直接跳到出口，不读边界外的字节。');
    if(!regs.CF)break;
    regs.CF=+(bytes[i]<10);regs.ZF=+(bytes[i]===10);
    step(9,'读偏移 '+i+' 的 '+asmHex(bytes[i])+'，与 0A 比较。ZF = '+regs.ZF+'。',i);
    step(10,regs.ZF?'相等，JE 跳到出口，保留下标。':'不相等，JE 不跳，继续执行 INC。',i);
    if(regs.ZF)break;
    regs.RAX=++i;regs.ZF=0;
    step(11,'下标前进到 '+i+'。INC 保留 CF，下一轮 CMP 将重新设置标志。');
    step(12,'无条件跳回 .Lnext。下一步检查长度，不会再次清零下标。');
  }
  step(14,i===n?'没有 LF，返回长度 '+n+'，等待更多数据。':'命中偏移 '+i+'。连同行尾共可消费 '+(i+1)+' 字节。',i<n?i:null);
  return frames;
}
function stackFrames(bytes){
  const frames=[],slots=['回到 main'],n=bytes.length;
  let sp=0xff8,used=0,left=n;
  const regs={RSP:asmAddr(sp),RSI:'原值',RDI:'原值',RBX:'原值',RAX:'—'};
  function step(line,note){
    regs.RSP=asmAddr(sp);
    frames.push({line,note,slots:slots.slice(),bytes,used,regs:{...regs}});
  }
  step(0,'已进入 complete_prefix。下方从当前栈顶向高地址排列，第一格是返回 main 的地址。');
  for(const [line,r] of [[6,'RBX'],[8,'RSI'],[10,'RDI']]){
    sp-=8;slots.unshift('原 '+r);
    step(line,'先保存 '+r+'。栈顶向小地址移动了 8 字节。');
  }
  sp-=32;slots.unshift('影子空间 · 32 B');
  step(12,'为 find_lf 留出四个参数槽。现在 RSP 能被 16 整除。');
  regs.RSI='0x2000';step(15,'示意数据从 0x2000 开始，RSI 保存下一次搜索的起点。');
  regs.RDI=n;step(16,'将剩余长度保存在 RDI 中。');
  regs.RBX=0;step(17,'累计保留长度清零。');
  while(true){
    step(19,'把当前指针 '+regs.RSI+' 复制到 RCX，作为参数一。');
    step(20,'把剩余长度 '+left+' 复制到 RDX，作为参数二。');
    sp-=8;slots.unshift('回到 CMP');
    step(21,'CALL 压入返回地址。两层返回地址同时存在。下一步走完 find_lf。');
    const k=scanFrames(bytes.slice(used)).at(-1).regs.RAX;
    sp+=8;slots.shift();regs.RAX=k;
    step(-1,'find_lf 执行 RET，弹出内层返回地址。RAX = '+k+'，下一条指令是 CMP。');
    step(22,'比较返回的下标 '+k+' 和本轮长度 '+left+'，CF = '+Number(k<left)+'。');
    step(23,k===left?'没有找到下一条完整记录，跳到 .Lfinish。':'找到了 LF，继续计算本轮消费量。');
    if(k===left)break;
    regs.RAX=k+1;step(24,'下标加 1，包含行尾共 '+(k+1)+' 字节。');
    used+=k+1;regs.RBX=used;step(25,'累计保留 '+used+' 字节。高亮部分会进入副本。');
    regs.RSI=asmAddr(0x2000+used);step(26,'指针移到刚才那条记录的末尾之后。');
    left-=k+1;regs.RDI=left;step(27,'还剩 '+left+' 字节。累计量与剩余量之和又等于 '+n+'。');
    step(28,'回到 .Lrecord，复用同一片影子空间。');
  }
  regs.RAX=used;step(30,'把最终长度移入返回寄存器 RAX，准备恢复调用者的 RBX。');
  sp+=32;slots.shift();step(31,'释放 32 字节影子空间。');
  for(const [line,r] of [[32,'RDI'],[33,'RSI'],[34,'RBX']]){
    regs[r]='原值';sp+=8;slots.shift();
    step(line,'恢复 '+r+'，RSP 增加 8。返回值仍在 RAX。');
  }
  sp+=8;slots.shift();step(35,'回到 main。保留 '+used+' 字节，末尾 '+left+' 字节不写入副本。');
  return frames;
}
function initLogExport(){
  const input=$('cutFile'),info=$('cutInfo'),download=$('cutDownload');
  let copy,name;
  function prepare(bytes,fileName){
    const keep=bytes.lastIndexOf(10)+1;
    name=fileName+'.clean';
    copy=new Blob([bytes.subarray(0,keep)],{type:'application/octet-stream'});
    info.textContent='共 '+bytes.length+' 字节，保留 '+keep+' 字节，舍弃 '+(bytes.length-keep)+' 字节。'+
      (keep?'输出文件为 '+name+'。':'没有完整行，副本将为空。');
    download.disabled=false;
  }
  $('cutSample').onclick=()=>{
    input.value='';
    prepare(new TextEncoder().encode('A\nBC\nX'),'sample.log');
  };
  input.onchange=async()=>{
    const file=input.files[0];
    download.disabled=true;
    copy=null;
    if(!file){info.textContent='请选择日志文件。';return}
    if(file.size>16*1024*1024){info.textContent='文件超过 16 MiB，请选择较小的快照。';return}
    info.textContent='正在本地读取…';
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(input.files[0]===file)prepare(bytes,file.name);
    }catch{
      if(input.files[0]===file)info.textContent='文件读取失败，请重新选择。';
    }
  };
  download.onclick=()=>{
    const a=document.createElement('a');
    a.download=name;
    a.href=URL.createObjectURL(copy);
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
}
function initAssembly(){
  initLogExport();
  const enc=s=>Array.from(new TextEncoder().encode(s));
  function mount(id,source,title,choices,build){
    const lab=$(id),lines=$(source).textContent.split('\n');
    lab.innerHTML='<div class="over">'+title+' · 教学模拟</div>'+
      '<div class="asm-cases">'+choices.map(([label],i)=>'<button data-example="'+i+'">'+label+'</button>').join('')+'</div>'+
      (id==='lfTrace'?'<label>自定义输入 · 最多 24 个 UTF-8 字节<textarea rows="2" placeholder="按回车插入换行"></textarea></label><div role="status" class="invalid"></div>':'')+
      '<div class="asm-memory"></div><div class="asm-regs"></div><div class="asm-state" aria-live="polite"></div>'+
      '<div class="playback"><button class="rewind">复位</button><button class="prev">上一步</button><button class="next">下一步 →</button><input aria-label="指令进度" type="range" min="0"><output></output></div>';
    const get=selector=>lab.querySelector(selector),slider=get('input'),input=get('textarea');
    let frames,index=0;
    function draw(i){
      index=i;
      const {line,note,bytes,regs,at,slots,used,base}=frames[i];
      const prev=frames[i-1]?.regs;
      const cells=bytes.map((b,k)=>'<span class="'+(k===at?'access':k<used?'kept':'')+'"><small>'+(base!=null?asmHex(0x1000+k,4):k)+'</small>'+asmHex(b)+'</span>').join('');
      let extra='';
      if(base!=null)extra='<div class="swatches">'+[0,4].map((j,k)=>'<span class="'+(base===j?'chosen':'')+'"><i style="background:rgb('+bytes.slice(j,j+3).join(',')+')"></i>像素 '+k+'</span>').join('')+'</div>';
      if(slots)extra='<div class="asm-stack"><b>栈顶 →</b> '+(slots.map(v=>'<span>'+v+'</span>').join('')||'已返回 main')+'</div>';
      get('.asm-memory').innerHTML='<div class="byte-row">'+cells+(input?'<span class="boundary"><small>'+bytes.length+'</small>END</span>':'')+'</div>'+extra;
      get('.asm-regs').innerHTML=Object.entries(regs).map(([k,v])=>'<span class="'+(prev&&v!==prev[k]?'changed':'')+'">'+k+' <b>'+v+'</b></span>').join('');
      const target=line<0?'lfAsm-L14':source+'-L'+line;
      const instruction=line<0?'ret  ·  find_lf':line?lines[line-1].trim():'函数入口';
      get('.asm-state').innerHTML='<div>'+(line?'<a href="#'+target+'">L'+(line<0?14:line)+' ↗</a>':'')+'<code>'+safe(instruction)+'</code></div><p>'+note+'</p>';
      slider.value=i;
      get('output').textContent=i+' / '+(frames.length-1);
      get('.prev').disabled=get('.rewind').disabled=i===0;
      get('.next').disabled=i===frames.length-1;
    }
    function load(value){
      frames=build(value);
      slider.max=frames.length-1;
      draw(0);
    }
    const options=all('[data-example]',lab);
    options.forEach((button,i)=>button.onclick=()=>{
      options.forEach(b=>b.setAttribute('aria-pressed',b===button));
      if(input){input.value='';get('.invalid').textContent=''}
      load(choices[i][1]);
    });
    if(input)input.oninput=()=>{
      const bytes=enc(input.value);
      get('.invalid').textContent=bytes.length>24?'超过 24 字节，仍显示上一次有效输入。':'';
      if(bytes.length>24)return;
      options.forEach(b=>b.setAttribute('aria-pressed','false'));
      load(bytes);
    };
    get('.rewind').onclick=()=>draw(0);
    get('.prev').onclick=()=>draw(index-1);
    get('.next').onclick=()=>draw(index+1);
    slider.oninput=()=>draw(Number(slider.value));
    options[0].click();
  }
  mount('pixelTrace','channelsAsm','交换红蓝通道',[['第二个像素',1],['第一个像素',0]],pixelFrames);
  mount('lfTrace','lfAsm','搜索 LF',[['OK + CRLF',enc('OK\r\nX')],['缺少换行',enc('OK')],['空行开头',enc('\nX')],['空块',[]],['中文',enc('猫\n')]],scanFrames);
  mount('stackTrace','prefixAsm','追踪栈帧',[['两行与残片',enc('A\nBC\nX')],['恰好一行',enc('A\n')],['只有残片',enc('X')],['空文件',[]]],stackFrames);
}
