'use strict';
function nodeWord(busy,down,masked){
  const raw=~(busy|down)>>>0;
  const word=masked?raw&63:raw;
  const ids=[];
  for(let v=word;v;v&=v-1)ids.push(64+31-Math.clz32(v&-v));
  return {word,ids,extra:ids.filter(i=>i>=70).length};
}
function swarByte(x){
  const pairs=x-((x>>>1)&85);
  const halves=(pairs&51)+((pairs>>>2)&51);
  return [x,pairs,halves,(halves+(halves>>>4))&15];
}
function carryDepth(n){return 31-Math.clz32((n+1)&-(n+1))}
function swap565(p){return ((p&31)<<11)|(p&2016)|(p>>>11)}
function trialDiv(s){
  const scale=2**s,m=Math.ceil(scale/10);
  let first=-1,bad=0;
  for(let x=0;x<65536;x++){
    if(Math.floor(x*m/scale)!==Math.floor(x/10)){
      if(first<0)first=x;
      ++bad;
    }
  }
  return {scale,m,first,bad};
}
function encodeId(x){
  const bytes=[];
  while(x>=128){bytes.push(128|(x&127));x>>>=7}
  return bytes.concat(x);
}
function readIds(bytes,n,delta){
  let p=0,prev=0;
  const rows=[];
  for(let k=0;k<n;k++){
    const start=p;
    let value=0;
    for(let i=0;;i++){
      if(p===bytes.length)return {rows,error:i?'继续位后缺少字节':'缺少整条记录',at:start};
      const b=bytes[p++];
      if(i===4&&b>15)return {rows,error:'第五字节超出四位',at:start};
      value+=(b&127)*2**(7*i);
      if(b<128){
        if(i&&b===0)return {rows,error:'冗余的高位零组',at:start};
        break;
      }
    }
    const id=delta?prev+value:value;
    if(id>0xffffffff)return {rows,error:'差分相加溢出',at:start};
    rows.push({id,value,bytes:bytes.slice(start,p)});
    prev=id;
  }
  return {rows,error:p===bytes.length?'':'还有多余字节',at:p};
}
function initBitOps(){
  const seq=n=>Array.from({length:n},(_,i)=>n-1-i);
  const bin=(v,n)=>v.toString(2).padStart(n,'0');
  const hex=(v,n=2)=>v.toString(16).padStart(n,'0').toUpperCase();
  const tiles=items=>items.map(([label,value])=>'<div>'+label+'<b>'+value+'</b></div>').join('');
  const cell=(text,cls='')=>'<span class="'+cls+'">'+text+'</span>';
  const row=(title,items,cls='')=>'<div class="word-row '+cls+'"><small>'+title+'</small>'+items.join('')+'</div>';
  function switches(id,label){
    return row(label,seq(8).map(i=>'<button id="'+id+i+'" aria-label="'+label+' '+(id==='pcBit'?i:64+i)+'"></button>'));
  }
  function sync(id,bits){
    for(const i of seq(8)){
      const b=$(id+i),on=(bits>>>i)&1;
      b.textContent=on;
      b.setAttribute('aria-pressed',String(!!on));
    }
  }
  let busy=55,down=8;
  $('bmRows').innerHTML=row('编号',seq(8).map(i=>cell(64+i,i>=6?'gap-slot':'')),'word-head')+
    switches('bmB','忙碌')+switches('bmD','维护')+
    row('有效',seq(8).map(i=>cell(+(i<6),i<6?'set-bit':'')))+
    '<div id="bmFree"></div>';
  function bitmap(){
    sync('bmB',busy);sync('bmD',down);
    const masked=$('bmMode').value==='mask';
    const {word,ids,extra}=nodeWord(busy,down,masked);
    $('bmFree').innerHTML=row('候选',seq(8).map(i=>word&(1<<i)?i<6?cell(1,'set-bit'):cell('×','gap-slot'):cell(0)));
    $('bmTotals').innerHTML=tiles([['集群候选',ids.length+1],['实际空闲',ids.length+1-extra],['无效编号',extra]]);
    const real=[63,...ids.filter(i=>i<70)];
    $('bmWhy').textContent='实际可用编号为 '+real.join('、')+'。'+(masked?'末字与 0x3F 相交，所有空位已排除。':'除图中标 × 的位置外，未画出的高 24 位也都被误选。');
  }
  for(const i of seq(8)){
    $('bmB'+i).onclick=()=>{busy^=1<<i;bitmap()};
    $('bmD'+i).onclick=()=>{down^=1<<i;bitmap()};
  }
  $('bmReset').onclick=()=>{busy=55;down=8;$('bmMode').value='raw';bitmap()};
  $('bmMode').onchange=bitmap;
  bitmap();

  function carry(){
    const n=+$('carryInput').value,t=carryDepth(n);
    $('carryN').textContent=n;
    $('carryPush').disabled=n===255;
    const slots=(x,next)=>seq(9).map(i=>cell((x>>i)&1,i===t&&next?'set-bit':i<t&&!next?'gap-slot':''));
    $('carryRows').innerHTML=row('槽号',seq(9).map(i=>cell(i)),'word-head')+row('插入前',slots(n,false))+row('插入后',slots(n+1,true));
    $('carryTotals').innerHTML=tiles([['插入后',n+1],['合并次数',t],['新块大小',2**t]]);
    $('carryWhy').textContent=(t?'合并原来的 '+Array.from({length:t},(_,i)=>2**i).join('、')+' 项块。':'槽 0 为空，无需合并。')+'新块写入槽 '+t+'。'+(t===8?'八个槽已满，需要额外的槽 8。':'');
  }
  $('carryInput').oninput=carry;
  $('carryEdge').onclick=()=>{$('carryInput').value=255;carry()};
  $('carryPush').onclick=()=>{$('carryInput').stepUp();carry()};
  $('carryReset').onclick=()=>{$('carryInput').value=23;carry()};
  carry();

  let x=180,step=1;
  $('pcRows').innerHTML=switches('pcBit','输入')+'<div id="pcSteps"></div>';
  function count(){
    sync('pcBit',x);
    const a=swarByte(x);
    $('pcSteps').innerHTML=a.slice(1,step+1).map((v,i)=>{
      const w=2**(i+1);
      return row(w+' 位组',seq(8/w).map(j=>{
        const c=(v>>>(w*j))&((1<<w)-1);
        return cell(bin(c,w)+'<b>'+c+'</b>',i+1===step?'set-bit':'');
      }));
    }).join('');
    $('pcStage').textContent=step+' / 3';
    $('pcPrev').disabled=!step;$('pcNext').disabled=step===3;
    $('pcWhy').textContent=['每一位代表一台机器。先猜一猜有多少个 1。','每对减去自己的高位，0x'+hex(x)+' − 0x'+hex((x>>>1)&85)+' = 0x'+hex(a[1])+'。','掩码 0x33 隔开两组，在各组内相加，得到 0x'+hex(a[2])+'。','合并两个半字节，'+(a[2]>>>4)+' + '+(a[2]&15)+' = '+a[3]+'，这就是输入的置位数。'][step];
  }
  for(const i of seq(8))$('pcBit'+i).onclick=()=>{x^=1<<i;count()};
  $('pcOnes').onclick=()=>{x=255;count()};
  $('pcZero').onclick=()=>{x=0;count()};
  $('pcPrev').onclick=()=>{step--;count()};
  $('pcNext').onclick=()=>{step++;count()};
  $('pcReset').onclick=()=>{x=180;step=1;count()};
  count();

  function pixel(){
    const [r,g,b]=['r','g','b'].map(key=>{
      const v=+$(key+'Field').value;
      $(key+'Level').textContent=v;
      return v;
    });
    const p=r*2048+g*32+b,q=swap565(p),rev=((p&255)<<8)|(p>>>8);
    const fields=(name,v)=>'<div><small>'+name+'</small><span>'+bin(v>>>11,5)+'</span><span>'+bin((v>>>5)&63,6)+'</span><span>'+bin(v&31,5)+'</span></div>';
    $('rgbFields').innerHTML=fields('RGB',p)+fields('BGR',q);
    $('rgbPreview').innerHTML=[['原字直送',p],['交换字节',rev],['交换位域',q]].map(([label,v])=>{
      const rgb=[(v&31)/31,((v>>>5)&63)/63,(v>>>11)/31].map(f=>Math.round(f*255));
      return '<div><i style="background:rgb('+rgb.join(',')+')"></i>'+label+'<b>0x'+hex(v,4)+'</b></div>';
    }).join('');
    $('rgbWhy').textContent='接收端按 BGR565 解读三个字。交换字节后绿色为 '+((rev>>>5)&63)+'，交换位域后绿色为 '+g+'。'+(r===b?'红蓝相等，直接发送也碰巧正确。':'');
  }
  for(const k of ['r','g','b'])$(k+'Field').oninput=pixel;
  for(const [key,r,g,b] of [['Red',31,0,0],['Green',0,63,0],['Reset',27,38,5]]){
    $('rgb'+key).onclick=()=>{$('rField').value=r;$('gField').value=g;$('bField').value=b;pixel()};
  }
  pixel();

  const trials=[16,17,18,19].map(trialDiv);
  function division(){
    const s=+$('divShift').value,n=+$('divValue').value;
    const {scale,m,first,bad}=trials[s-16],q=Math.floor(n/10);
    const pos=n*m/scale-q,computed=Math.floor(n*m/scale);
    $('divPower').textContent=s;$('divId').textContent=n;
    $('divFirst').disabled=first<0;
    $('divResults').innerHTML=tiles([['乘数 M',m],['正确桶号',q],['乘法移位结果',computed],['错分总数',bad]]);
    $('divMark').style.left=(pos*70)+'%';
    $('divMark').classList.toggle('miss',q!==computed);
    $('divWhy').textContent='距本桶起点 '+pos.toFixed(7)+'，'+(q===computed?'仍在桶内。':'已跨过下一桶边界。')+'遍历 65,536 个编号，'+(first<0?'全部正确。':'首次出错在 '+first+'。');
  }
  $('divShift').oninput=$('divValue').oninput=division;
  $('divFirst').onclick=()=>{$('divValue').value=trials[$('divShift').value-16].first;division()};
  $('divLast').onclick=()=>{$('divValue').value=65535;division()};
  $('divReset').onclick=()=>{$('divShift').value=16;$('divValue').value=16389;division()};
  division();

  function logs(){
    const delta=$('idsMode').value==='delta',fault=$('idsFault').value;
    const parts=$('idsInput').value.trim().split(/[\s,，]+/),ids=parts.map(Number);
    $('idsTotals').replaceChildren();$('idsBytes').replaceChildren();
    if(parts.length>16||parts.some((p,i)=>!/^\d+$/.test(p)||ids[i]>0xffffffff)){
      $('idsWhy').textContent='请输入 1 至 16 个十进制整数，范围 0 至 4294967295。';return;
    }
    if(delta&&ids.some((v,i)=>i&&v<ids[i-1])){
      $('idsWhy').textContent='差分模式要求编号不下降。请调整顺序或选择直接编码。';return;
    }
    const chunks=ids.map((v,i)=>encodeId(delta&&i?v-ids[i-1]:v));
    const bytes=chunks.flat();
    const total=bytes.length;
    if(fault==='cut')bytes.pop();
    if(fault==='long')bytes.splice(0,chunks[0].length,128,0);
    if(fault==='high')bytes.splice(0,chunks[0].length,255,255,255,255,16);
    const {rows,error,at}=readIds(bytes,ids.length,delta);
    $('idsTotals').innerHTML=tiles([['定长字节',ids.length*4],['编码字节',total],['收到字节',bytes.length],['恢复条数',rows.length]]);
    const group=(value,buf,id,cls='')=>'<div class="'+cls+'"><span>'+value+'</span><div>'+
      (buf===null?'收到的字节':buf.map(v=>'<b>'+hex(v)+'</b>').join(''))+'</div><span>'+id+'</span></div>';
    $('idsBytes').innerHTML=group(delta?'差值':'原值',null,'恢复编号','id-head')+
      rows.map(r=>group(r.value,r.bytes,r.id)).join('')+
      (error?group('失败',bytes.slice(at,at+5),'—','gap-slot'):'');
    $('idsWhy').textContent=error?'在第 '+(rows.length+1)+' 条停止，'+error+'。未提交这一条。':
      '逐项还原成功。仅比较载荷，'+(total>4*ids.length?'多用 ':'节省 ')+Math.abs(total-4*ids.length)+' 字节。';
  }
  $('idsInput').oninput=logs;$('idsMode').onchange=$('idsFault').onchange=logs;
  for(const [key,values] of [['Wide','300000000 600000000 900000000 1200000000'],['Edge','127 255'],['Reset',$('idsInput').defaultValue]]){
    $('ids'+key).onclick=()=>{$('idsInput').value=values;$('idsMode').value='delta';$('idsFault').value='ok';logs()};
  }
  logs();
}
