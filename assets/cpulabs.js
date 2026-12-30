'use strict';
const cpuBits=(n,len)=>n.toString(2).padStart(len,'0');
const cpuHex=(n,len=4)=>n.toString(16).toUpperCase().padStart(len,'0');
const cpuVal=id=>Number($(id).value);
const cpuText=(id,value)=>{$(id).textContent=value};
const cpuStats=(id,pairs)=>{
  $(id).innerHTML=pairs.map(([name,num])=>'<div>'+name+'<b>'+num+'</b></div>').join('');
};
const cpuRow=cells=>'<tr>'+cells.map(t=>'<td>'+t+'</td>').join('')+'</tr>';
function cpuControls(ids,draw){
  for(const id of ids){
    const el=$(id);
    if(el.tagName==='SELECT')el.onchange=draw;
    else el.oninput=draw;
  }
  draw();
}
function cpuPick(id,values,draw){
  $(id).onclick=()=>{
    for(const [key,v] of Object.entries(values))$(key).value=v;
    draw();
  };
}

function initCircuits(){
  function clock(){
    const n=cpuVal('clkCount'),a=cpuVal('clkSplit'),period=50+Math.max(a,300-a);
    const before=n*350, after=(n+1)*period, max=Math.max(before,after);
    cpuText('clkN',n);
    $('clkBars').innerHTML=[['单级',before,350],['两级',after,2*period]].map(([s,end,first])=>
      '<div><span>'+s+'</span><div><i style="width:'+100*end/max+'%"><b style="width:'+100*first/end+'%"></b></i></div><span>'+end+' ps</span></div>').join('');
    cpuStats('clkData',[['新周期',period+' ps'],['首组输出',period*2+' ps'],['全部输出',after+' ps']]);
    cpuText('clkWhy','单级用 '+n+' 拍，两级用 '+(n+1)+' 拍。'+(before===after?'两者用时相等。':'两级一共'+(before>after?'节省 ':'多花 ')+Math.abs(after-before)+' ps。'));
  }
  cpuControls(['clkSplit','clkCount'],clock);
  cpuPick('clkReset',{clkCount:8,clkSplit:130},clock);

  let level=3,col=6;
  function prefix(){
    const a=cpuVal('gpA'),b=cpuVal('gpB'),cin=cpuVal('gpCin');
    const {layers,sum,carry}=gpLayers(a,b,cin);
    const code=r=>r.g?'G':r.p?'P':'K';
    const cols=[7,6,5,4,3,2,1,0];
    const gap=2**(level-1);
    cpuText('gpAv',a);cpuText('gpBv',b);
    const grid=$('gpGrid');
    grid.innerHTML=['位','A','B'].map((key,j)=>'<span>'+key+'</span>'+cols.map(i=>'<span>'+(j?((j===1?a:b)>>i)&1:i)+'</span>').join('')).join('')+
      layers.map((row,k)=>'<span>'+['初始','距 1','距 2','距 4'][k]+'</span>'+cols.map(i=>{
        const source=k===level-1&&(i===col||i===col-gap);
        return '<button data-gp="'+k+'-'+i+'" aria-label="第 '+k+' 层第 '+i+' 列 '+code(row[i])+'" aria-pressed="'+(k===level&&i===col)+'" class="'+(source?'gp-parent':'')+'">'+code(row[i])+'</button>';
      }).join('')).join('');
    const term=(k,i)=>'['+i+':'+layers[k][i].lo+'] '+code(layers[k][i]);
    const current=term(level,col);
    const equation=level===0?'单列 '+((a>>col)&1)+' 和 '+((b>>col)&1)+' → '+current:
      col<gap?'右侧已到边界，沿用 '+current:term(level-1,col)+' ∘ '+term(level-1,col-gap)+' → '+current;
    cpuText('gpWhy',equation+'。'+(layers[level][col].lo?'尚未覆盖最低位。':'已覆盖最低位，c'+(col+1)+' = '+((carry>>col)&1)+'。'));
    cpuStats('gpData',[['进位出 c₈…c₁',cpuBits(carry,8)],['和的低八位',cpuBits(sum&255,8)],['完整和',sum]]);
  }
  $('gpGrid').onclick=e=>{
    const key=e.target.dataset.gp;
    if(!key)return;
    [level,col]=key.split('-').map(Number);
    prefix();$('gpGrid').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  cpuControls(['gpA','gpB','gpCin'],prefix);
  cpuPick('gpPass',{gpA:255,gpB:0,gpCin:1},prefix);
  cpuPick('gpReset',{gpA:127,gpB:1,gpCin:0},()=>{level=3;col=6;prefix()});

  function alu(){
    const a=cpuVal('aluA'),b=cpuVal('aluB'),sub=$('aluOp').value==='sub', r=alu8(a,b,sub);
    const signed=x=>x>=128?x-256:x;
    cpuText('aluAv',a);cpuText('aluBv',b);
    cpuText('aluPath',a+' + '+r.y+' + '+Number(sub)+' = '+(r.low+256*r.c)+'  →  '+r.c+' | '+cpuBits(r.low,8));
    cpuStats('aluData',[['C',r.c],['N',r.n],['Z',r.z],['V',r.v]]);
    const cmp=(x,y,lt)=>x+(lt?' < ':r.z?' = ':' > ')+y;
    cpuText('aluWhy',sub?'无符号按 1 − C 判小于，'+cmp(a,b,1-r.c)+'。补码按 N 异或 V 判小于，'+cmp(signed(a),signed(b),r.n^r.v)+'。':
      '低八位按无符号读是 '+r.low+'，按补码读是 '+signed(r.low)+'。补码精确和为 '+(signed(a)+signed(b))+'。');
  }
  cpuControls(['aluA','aluB','aluOp'],alu);
  cpuPick('aluReset',{aluA:128,aluB:1,aluOp:'sub'},alu);
  cpuPick('aluTie',{aluA:100,aluB:100,aluOp:'sub'},alu);

  function booth(){
    const a=cpuVal('boothA'),b=cpuVal('boothB'),r=boothTrace(a,b);
    cpuText('boothAv',a);cpuText('boothBv',b);
    cpuText('boothInput','B = '+cpuBits(b&255,8)+'  |  0  ← 补位');
    $('boothRows').innerHTML=r.terms.map((q,i)=>cpuRow([i,cpuBits(q.code,3),q.digit,q.term,cpuHex(q.word)])).join('');
    $('boothTree').innerHTML=[...r.levels,[r.word]].map((row,i)=>'<div><span>'+['四行','压缩 1','压缩 2','相加'][i]+'</span>'+
      row.map(x=>'<b>'+cpuHex(x)+'</b>').join('')+'</div>').join('');
    cpuText('boothWhy','每层行和取低 16 位，都是 '+cpuHex(r.word)+'。按补码读回，'+a+' × ('+b+') = '+r.product+'。');
  }
  cpuControls(['boothA','boothB'],booth);
  cpuPick('boothEdge',{boothA:-128,boothB:-128},booth);
  cpuPick('boothOnes',{boothA:10,boothB:63},booth);
  cpuPick('boothReset',{boothA:10,boothB:12},booth);
}

function initIsa(){
  function encode(){
    const wide=cpuVal('encWidth')===64;
    $('encRows').innerHTML=[
      ['x86-64',wide?'add rax, rcx':'add eax, ecx',wide?'48 01 C8':'01 C8',wide?3:2],
      ['A64',wide?'add x0, x0, x2':'add w0, w0, w2',wide?'00 00 02 8B':'00 00 02 0B',4],
      [wide?'RV64':'RV32','add x10, x10, x5','33 05 55 00',4]
    ].map(cpuRow).join('');
    cpuText('encWhy',wide?'第一行多一个前缀 48，第二行的最高位从 0 变为 1，第三行由 XLEN 选择宽度，字节不变。':
      '两字节或四字节都能表示这里的加法。第一行由 EAX 同时给出一个源和目的。');
  }
  cpuControls(['encWidth'],encode);
  cpuPick('encReset',{encWidth:32},encode);

  function rv(){
    const hex=$('rvWord').value;
    const valid=/^[0-9a-fA-F]{8}$/.test(hex);
    $('rvWord').setAttribute('aria-invalid',!valid);
    if(!valid){
      cpuText('rvWhy','请输入八位十六进制指令字，例如 00550533。');
      cpuText('rvFields','');cpuText('rvData','');return;
    }
    const w=parseInt(hex,16), bits=cpuBits(w,32), r=decodeRv(w);
    let start=0;
    $('rvFields').innerHTML=r.fields.map(([key,len])=>{
      const segment=bits.slice(start,start+len), hi=31-start;
      start+=len;
      return '<div><small>'+hi+':'+(32-start)+'</small><b>'+segment+'</b><span>'+key+' = '+parseInt(segment,2)+'</span></div>';
    }).join('');
    const inst=r.op==='?'?'未覆盖':r.op+' x'+r.rd+', '+(r.op==='LW'?r.offset+'(x'+r.rs1+')':'x'+r.rs1+', x'+r.rs2);
    cpuStats('rvData',[['内存字节',cpuHex(w,8).match(/../g).reverse().join(' ')],['译码结果',inst]]);
    cpuText('rvWhy',r.op==='?'?'当前只解码三种操作，图中按 R 型候选字段切分。':
      r.op==='LW'?'高十二位按补码读，字节偏移为 '+r.offset+'。基址来自 x'+r.rs1+'。':
      '读 x'+r.rs1+' 与 x'+r.rs2+'，求'+(r.op==='ADD'?'和':'积')+'。'+(r.rd?'低 32 位写入 x'+r.rd+'。':'写 x0 不保留结果。'));
  }
  cpuControls(['rvWord'],rv);
  for(const [id,word] of Object.entries({rvMul:'02550533',rvLoad:'0085A283',rvMinus:'FFC5A283',rvSub:'40550533',rvReset:'00550533'}))
    cpuPick(id,{rvWord:word},rv);

  function address(){
    const base=cpuVal('addrBase'),i=cpuVal('addrItem'),off=4*(i-base);
    const data=[10,7,1],addr=j=>'0x'+cpuHex(4096+4*j);
    $('addrCells').innerHTML=data.map((v,j)=>'<div class="'+(i===j?'active':'')+'"><small>'+addr(j)+'</small><b>'+cpuHex(v,2)+' 00 00 00</b><span>x['+j+'] = '+v+(j===base?' · 基址':'')+'</span></div>').join('');
    cpuStats('addrData',[['字节偏移',off],['LW 立即数',cpuHex(off&4095,3)],['有效地址',addr(i)]]);
    cpuText('addrWhy',addr(base)+(off<0?' − ':' + ')+Math.abs(off)+' = '+addr(i)+'，读出 '+data[i]+'。指令字为 '+cpuHex((((off&4095)<<20)|0x5a283)>>>0,8)+'。');
  }
  cpuControls(['addrBase','addrItem'],address);
  cpuPick('addrReset',{addrBase:0,addrItem:2},address);

  let stage=0;
  function abi(){
    const kind=$('abiKind').value,win=kind==='win',x86=win||kind==='sysv';
    const [s,x,w,d]=({win:['ECX','RDX','R8D','EAX'],sysv:['EDI','RSI','EDX','EAX'],
      arm:['W0','X1','W2','W0'],rv:['a0','a1','a2','a0']})[kind];
    cpuStats('abiArgs',[['sum = 127',s],['x = 0x1000',x],['w = 1',w],['返回 128',d]]);
    const stack=8192-(win&&stage>0&&stage<4?32:0)-(x86&&stage===2?8:0);
    const link=x86?'栈顶':kind==='arm'?'X30':'ra';
    $('abiSteps').innerHTML=['准备','调用前','函数入口','返回后','收尾'].map((label,i)=>
      '<button data-stage="'+i+'" aria-pressed="'+(i===stage)+'">'+label+'</button>').join('');
    cpuText('abiState',(x86?'RSP':'SP')+' = 0x'+cpuHex(stack)+'　余数 mod 16 = '+stack%16);
    cpuText('abiWhy',[
      '调用者已经放好三个参数，栈指针满足 16 字节对齐。',
      win?'减去 32 字节，给四个寄存器参数预留影子区。':'这个例子无需额外的栈参数或影子区。',
      '返回地址在'+link+'。'+(x86?'CALL 刚压入八字节。':'链接指令没有改变 SP。'),
      '调用者从 '+d+' 取得 128。'+(x86?'RET 已弹出栈顶返回地址。':'返回时沿链接寄存器跳转。'),
      win?'调用者收回影子区，RSP 回到 0x2000。':'无需回收额外空间，栈指针仍为 0x2000。'
    ][stage]);
  }
  $('abiSteps').onclick=e=>{
    if(!e.target.matches('button'))return;
    stage=Number(e.target.dataset.stage);abi();
    $('abiSteps').children[stage].focus({preventScroll:true});
  };
  cpuControls(['abiKind'],abi);
  cpuPick('abiReset',{abiKind:'win'},()=>{stage=0;abi()});
}
