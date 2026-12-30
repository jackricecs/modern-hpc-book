'use strict';

function portSchedule(k,latency,piped,count=12){
  const free=Array(k).fill(0),interval=piped?1:latency;
  let port=0;
  return Array.from({length:count},(_,i)=>{
    const chain=i%k, start=Math.max(free[chain],port), end=start+latency;
    const idle=start-port;
    free[chain]=end;port=start+interval;
    return {chain,start,end,idle};
  });
}

function initILP(){
  const renamed=runCore({vote:false,latency:3}).rows;
  function rename(){
    const n=cpuVal('renameAt'),map=Array.from({length:11},(_,i)=>i);
    cpuText('renameN',n);
    $('renamePrev').disabled=n===0;$('renameNext').disabled=n===6;
    $('renameRows').innerHTML=renamed.slice(0,n).map(r=>{
      const old=map[r.dst];
      map[r.dst]=r.id+11;
      return cpuRow(['I'+(r.pc+1),'P'+r.a,'P'+r.b,'P'+(11+r.id),'P'+old]);
    }).join('')||'<tr><td colspan="5">还没有分配新标签</td></tr>';
    cpuStats('renameMap',[['R6 映射','P'+map[6]],['R7 映射','P'+map[7]],['I2 的乘积源',n<2?'—':'P11']]);
    cpuText('renameWhy',[
      'R6 和 R7 仍然指向它们的初始版本。','I1 把乘积的去处记作 P11。','I2 先读旧 P7 和 P11，再把 R7 指向 P12。',
      'I3 把 R6 改指 P13。较早的 I2 仍读 P11，可以放心让 I3 先执行。','I4 要等 P12 和 P13，不会误用 I1 的 P11。',
      'R6 第三次换名字。I2 和 I4 已经各有自己的乘积源。','最后一次加法读取 P14 与 P15，结果放进 P16。'
    ][n]);
  }
  cpuControls(['renameAt'],rename);
  $('renamePrev').onclick=()=>{$('renameAt').stepDown();rename()};
  $('renameNext').onclick=()=>{$('renameAt').stepUp();rename()};
  cpuPick('renameReset',{renameAt:3},rename);

  function ports(){
    const k=cpuVal('portK'),l=cpuVal('portDelay'),p=!!cpuVal('portMode');
    const rows=portSchedule(k,l,p),end=rows.at(-1).end;
    const bound=Math.min(k/l,p?1:1/l);
    cpuText('portValue',l);
    $('portChart').innerHTML='<table class="cpu-chart"><tbody>'+['链','发射','可用'].map((s,i)=>
      '<tr><th scope="row">'+s+'</th>'+rows.map(r=>'<td class="'+(r.idle&&i===1?'held':!i&&r.chain===0?'execute':'')+'">'+['ABCD'[r.chain],r.start,r.end][i]+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    cpuStats('portData',[['最后结果时刻',end],['12 项平均速率',(12/end).toFixed(3)],['稳态上界',bound.toFixed(3)]]);
    const wait=rows.find(r=>r.idle);
    cpuText('portWhy',(wait?'橙色格之前端口已空，但同链数据没到。第一次因此等了 '+wait.idle+' 拍。':'端口每次空出来，都有就绪的乘法可接。')+'速率单位为项 / 拍。');
  }
  cpuControls(['portK','portDelay','portMode'],ports);
  cpuPick('portReset',{portK:3,portDelay:3,portMode:1},ports);

  const times=$('chainsOut').textContent.trim().split(/\r?\n/).slice(1,-1).map(l=>l.split(/\s+/).map(Number));
  for(const [i] of times)$('chainPair').add(new Option('第 '+i+' 对',i));
  const med=i=>times.map(r=>r[i]).sort((a,b)=>a-b)[Math.floor(times.length/2)];
  function sample(){
    const which=$('chainPair').value;
    const [a,b]=which==='median'?[med(1),med(2)]:times[+which].slice(1);
    $('chainBars').innerHTML=[['串行',a],['交错',b]].map(([name,t])=>
      '<div><span>'+name+'</span><div><i style="width:'+100*t/Math.max(a,b)+'%"><b></b></i></div><span>'+t+' ns</span></div>').join('');
    cpuStats('chainData',[['串行 ns / 更新',(a/2**22).toFixed(3)],['交错 ns / 更新',(b/2**22).toFixed(3)],['用时比',(a/b).toFixed(2)+'×']]);
    cpuText('chainWhy',(which==='median'?'分别取两列中位数。':(+which%2?'这一对先测交错。':'这一对先测串行。'))+'两次用时相差 '+((a-b)/1e6).toFixed(4)+' ms。');
  }
  cpuControls(['chainPair'],sample);cpuPick('chainReset',{chainPair:'median'},sample);
}

function initCorePanel(key,vote){
  const field=(id,label,options,initial)=>'<label>'+label+'<select id="'+key+id+'">'+
    options.map(item=>{
      const [v,s]=Array.isArray(item)?item:[item,item];
      return '<option value="'+v+'"'+(v===initial?' selected':'')+'>'+s+'</option>';
    }).join('')+'</select></label>';
  const area=(name,title)=>'<div class="scroll" id="'+key+name+'" aria-label="'+title+'"></div>';
  const panel=$(key+'Panel');
  panel.innerHTML='<div class="num-controls">'+field('Order','发射',[[0,'乱序'],[1,'顺序']],0)+
    field('Width','宽度',[1,2],2)+field('Cap','ROB 项数',[2,4,6,9],9)+
    field('Latency','乘法延迟',[1,3,5],vote?5:3)+field('Unit','乘法器',[[1,'每拍可接'],[0,'完成后再接']],1)+'</div>'+
    (vote?'<div class="num-controls">'+field('Water','水的分数',[100,128,150],100)+
      field('Prediction','预测初态',[[0,'0 · 强 N'],[1,'1 · 弱 N'],[2,'2 · 弱 T'],[3,'3 · 强 T']],1)+
      '<button id="cpuDownload">导出 CSV</button></div>':'')+
    '<div class="num-results" id="'+key+'Data"></div><div class="cpu-steps" id="'+key+'Steps"></div>'+
    (vote?'<div class="core-marks" id="cpuMarks" role="group" aria-label="跳到关键事件"></div>':'')+
    '<div class="core-watch" id="'+key+'Watch"></div>'+
    '<small>D 分配　X 发射　━ 执行中　W 结果到达　C 提交　· 等待'+(vote?'　F 撤销':'')+'</small>'+
    area('Chart','动态指令与时钟周期')+
    '<div class="core-events" id="'+key+'Events" role="status"></div>'+
    '<div class="cpu-subhead">拍末的寄存器</div>'+area('Map','寄存器映射与已提交的值')+
    '<div class="cpu-subhead">ROB 从队首到队尾</div>'+area('Rob','在途指令')+
    '<div class="num-message" id="'+key+'Why"></div>';
  const inputs=all('select',panel),initial=inputs.map(el=>el.value);
  const play=cpuPlayhead(key,vote?7:3,()=>{
    inputs.forEach((el,i)=>el.value=initial[i]);build();
  });
  const val=id=>cpuVal(key+id);
  const matrix=(name,heads,rows)=>{
    $(key+name).innerHTML='<table><thead><tr>'+heads.map(s=>'<th>'+s+'</th>').join('')+
      '</tr></thead><tbody>'+rows.map(cpuRow).join('')+'</tbody></table>';
  };
  const mark=(r,t)=>{
    if(t<r.d||t>(r.flush||r.c))return [''];
    if(r.flush===t)return ['F','kill'];
    if(r.c===t)return ['C','finish'];
    if(r.w===t)return ['W','ready'];
    if(r.x===t)return ['X','execute'];
    if(r.d===t)return ['D','allocate'];
    if(r.x&&t>r.x&&(!r.w||t<r.w))return ['━','execute'];
    return ['·',r.w&&t>r.w?'ready':''];
  };
  function build(){
    const seed=vote?val('Prediction'):1;
    const cfg={ordered:!!val('Order'),width:val('Width'),capacity:val('Cap'),latency:val('Latency'),
      piped:!!val('Unit'),vote,taken:seed>=2,water:vote?val('Water'):100};
    const sim=runCore(cfg);
    const actual=128>cfg.water;
    const opposite=runCore({...cfg,ordered:!cfg.ordered});
    const labels=sim.rows.map(r=>'#'+(r.id+1)+' I'+(r.pc+1)+' '+r.op);
    cpuStats(key+'Data',[['总周期',sim.cycles],[cfg.ordered?'改乱序':'改顺序',opposite.cycles],
      ['提交总数',sim.rows.filter(r=>r.c).length],['最终分数',sim.score]]);
    const branch=sim.rows.find(r=>r.op==='B');
    if(vote){
      const first=sim.rows.find(r=>r.dst===10&&r.w);
      const final=sim.rows.find(r=>r.dst===10&&r.c);
      $('cpuMarks').innerHTML=[[first.w,'#'+(first.id+1)+' 完成'],[branch.w,'判定方向'],[final.c,'#'+(final.id+1)+' 提交']]
        .sort((a,b)=>a[0]-b[0]).map(([t,label])=>'<button data-t="'+t+'">第 '+t+' 拍 · '+label+'</button>').join('');
    }
    play(sim.cycles,(now,seek)=>{
      const f=sim.frames[now];
      const show=v=>v===null?'未就绪':v===-1?'未交付':v;
      const dst=vote?10:7;
      $(key+'Watch').innerHTML='<span>R'+dst+' 最新版本 <b>P'+f.map[dst]+' = '+show(f.current[dst])+'</b></span>'+
        '<span>R'+dst+' 已提交值 <b>'+show(f.reg[dst])+'</b></span>';
      if(vote){
        $('cpuMarks').onclick=e=>{if(e.target.dataset.t)seek(Number(e.target.dataset.t))};
        for(const b of $('cpuMarks').children)b.setAttribute('aria-pressed',Number(b.dataset.t)===now);
      }
      cpuTimeline(key+'Chart',labels,sim.cycles,now,(i,t)=>mark(sim.rows[i],t),seek);
      $(key+'Events').innerHTML='<b>第 '+now+' 拍</b><ul>'+f.events.map(e=>'<li>'+e+'</li>').join('')+'</ul>';
      const regs=vote?[6,7,10]:[6,7];
      matrix('Map',['名字',...regs.map(i=>'R'+i)],[
        ['最新映射',...regs.map(i=>'P'+f.map[i])],
        ['该版本的值',...regs.map(i=>show(f.current[i]))],
        ['已提交值',...regs.map(i=>show(f.reg[i]))]
      ]);
      if(f.entries.length){
        matrix('Rob',['动态号 / 程序号','源标签','目的','状态','还缺 / 结果'],f.entries.map(entry=>{
          const r=sim.rows[entry.id];
          return [labels[r.id],'P'+r.a+'，P'+r.b,r.dst<0?'方向':'P'+(r.id+11),entry.state,
            entry.value!==null?(r.op==='B'?(entry.value?'T':'N'):entry.value):entry.wait.length?entry.wait.map(v=>'P'+v).join('、'):'源已齐'];
        }));
      }else cpuText(key+'Rob','队列为空');
      let msg='占用 '+f.entries.length+' / '+cfg.capacity+' 项。';
      if(vote){
        if(branch.w<=now){
          const next=Math.min(3,Math.max(0,seed+(actual?1:-1)));
          msg+='实际 '+(actual?'T':'N')+'，计数器 '+seed+' → '+next+'。';
        }else msg+='还没解析分支，计数器为 '+seed+'。';
        msg+=now===sim.cycles?'顺序核对通过，选“'+(actual?'茶':'水')+'”。':'R10 只有在正确路径提交后才会交付。';
      }else msg+=now===sim.cycles?'六次提交均与顺序程序相同。':'表中 P 编号指向最新版本，R 的已提交值可能来自旧版本。';
      cpuText(key+'Why',msg);
    },0);
    if(vote)$('cpuDownload').onclick=()=>{
      const href=URL.createObjectURL(new Blob([coreCsv(sim.rows)],{type:'text/csv;charset=utf-8'}));
      const link=document.createElement('a');link.href=href;link.download='cpu-trace.csv';
      link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
    };
  }
  cpuControls(inputs.map(el=>el.id),build);
}
