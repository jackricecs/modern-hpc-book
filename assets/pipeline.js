'use strict';
// Shared manual playhead for five-stage and out-of-order timelines.
function cpuPlayhead(prefix,initial,reset) {
  const host=$(prefix+'Steps');
  host.innerHTML='<div class="num-controls"><button class="prev">上一拍</button><button class="next solid">下一拍</button><button class="end">末拍</button><button class="reset">复位</button></div>'+
    '<label class="num-slider"><output></output><input type="range" min="1" aria-label="选择周期"></label>';
  const slider=host.querySelector('input');
  let now=initial, last=1, draw;
  function seek(i){
    now=Math.min(last,Math.max(Number(slider.min),i));
    slider.value=now;
    host.querySelector('output').textContent='第 '+now+' / '+last+' 拍';
    host.querySelector('.prev').disabled=now<=Number(slider.min);
    host.querySelector('.next').disabled=host.querySelector('.end').disabled=now===last;
    draw(now,seek);
  }
  host.querySelector('.prev').onclick=()=>seek(now-1);
  host.querySelector('.next').onclick=()=>seek(now+1);
  host.querySelector('.end').onclick=()=>seek(last);
  host.querySelector('.reset').onclick=()=>{now=initial;reset()};
  slider.oninput=()=>seek(Number(slider.value));
  return (max,render,min=1)=>{
    last=max;draw=render;slider.min=min;slider.max=last;seek(now);
  };
}

function cpuFollowColumn(wrap) {
  const target=wrap.querySelector('button[aria-pressed=true]');
  if(!target||!wrap.clientWidth)return;
  const b=target.getBoundingClientRect(),box=wrap.getBoundingClientRect();
  const first=wrap.querySelector('th').offsetWidth;
  if(b.right>box.right-1||b.left<box.left+first)
    wrap.scrollLeft+=(b.left+b.right)/2-box.left-(box.width+first)/2;
}

function cpuTimeline(id,labels,total,now,cell,seek) {
  const wrap=$(id),times=Array.from({length:total},(_,i)=>i+1);
  const name=wrap.getAttribute('aria-label')||'指令时序，按列选择周期';
  if(!wrap.firstChild&&typeof ResizeObserver==='function'){
    // A hidden chapter has no width until the reader first opens it.
    new ResizeObserver(()=>cpuFollowColumn(wrap)).observe(wrap);
  }
  wrap.innerHTML='<table class="cpu-chart" aria-label="'+name+'"><thead><tr><th>指令</th>'+
    times.map(t=>'<th><button data-t="'+t+'" tabindex="'+(t===(now||1)?0:-1)+'" aria-label="第 '+t+' 拍" aria-pressed="'+(t===now)+'">'+t+'</button></th>').join('')+
    '</tr></thead><tbody>'+labels.map((label,i)=>'<tr><th scope="row">'+label+'</th>'+
      times.map(t=>{
        const [symbol,cls]=cell(i,t);
        return '<td class="'+(t===now?'now ':'')+(cls||'')+'">'+symbol+'</td>';
      }).join('')+'</tr>').join('')+'</tbody></table>';
  const selectColumn=t=>{
    seek(Math.min(total,Math.max(1,t)));
    wrap.querySelector('button[tabindex="0"]').focus({preventScroll:true});
  };
  wrap.onclick=e=>{if(e.target.dataset.t)selectColumn(Number(e.target.dataset.t))};
  wrap.onkeydown=e=>{
    const t=Number(e.target.dataset.t);
    if(!t)return;
    const next={ArrowLeft:t-1,ArrowRight:t+1,Home:1,End:total}[e.key];
    if(next!==undefined){e.preventDefault();selectColumn(next)}
  };
  cpuFollowColumn(wrap);
}

function initPipeline(){
  function attach(branch){
    const key=branch?'branch':'pipe';
    const controls=branch?{branchWater:100}:{pipeOrder:'pairs',pipeBypass:1,pipePort:0};
    const play=cpuPlayhead(key,branch?4:3,()=>{
      for(const [id,v] of Object.entries(controls))$(id).value=v;
      build();
    });
    function build(){
      const taken=128>cpuVal('branchWater');
      const bypass=branch||!!cpuVal('pipeBypass');
      const sim=fiveStage({order:branch?'branch':$('pipeOrder').value,bypass,shared:!branch&&!!cpuVal('pipePort'),taken});
      const names=['F','D','X','M','W'], identify=i=>sim.label[i]||'—';
      play(sim.cycles,(now,seek)=>{
        const frame=sim.frames[now-1], [f,d,x,m,w]=frame.stages;
        $(key+'Slots').innerHTML=names.map((s,k)=>{
          const bad=k<2&&frame.flush,wait=k<2&&frame.hold&&frame.stages[k]!==null;
          return '<div class="'+(bad||wait||(!k&&frame.denied)?'warn':'')+'"><small>'+s+'</small><b>'+
            (!k&&frame.denied?'忙':identify(frame.stages[k])+(bad?'×':wait?'!':''))+'</b></div>';
        }).join('');
        const labels=sim.blocked?[...sim.label,'端口']:sim.label;
        cpuTimeline(key+'Chart',labels,sim.cycles,now,(i,t)=>{
          const r=sim.frames[t-1], pos=r.stages.indexOf(i);
          if(i===sim.label.length)return r.denied?['忙','held']:[''];
          if(pos<0)return [''];
          if(pos<2&&r.flush)return [names[pos]+'×','kill'];
          if(pos<2&&r.hold)return [names[pos]+'!','held'];
          return [names[pos],pos===2?'execute':pos===4?'finish':''];
        },seek);
        const events=[];
        if(frame.denied)events.push(identify(m)+' 的数据读取占用端口，F 不能取新指令');
        if(frame.hold)events.push(identify(d)+' 等待 '+frame.waiting.map(identify).join(' 和 ')+'，下拍 X 插入气泡');
        if(frame.flush)events.push('128 大于 '+cpuVal('branchWater')+'，撤销 '+identify(d)+' 和 '+identify(f)+'，下拍取 J');
        else if(branch&&x===1)events.push('128 没有超过 '+cpuVal('branchWater')+'，保留 N1 和 N2');
        else if(!branch&&m!==null&&identify(m).startsWith('L'))events.push(identify(m)+' 到拍末才读出 '+[120,7,1][Number(identify(m)[1])-1]);
        if(!branch&&x!==null&&identify(x).startsWith('A'))events.push(identify(x)+' 算出 '+[120,127,128][Number(identify(x)[1])-1]);
        if(w!==null)events.push(identify(w)+' 完成，第 '+frame.retired+' 条有效指令');
        if(!events.length)events.push(f===null?'不再取新指令，后级继续推进':'取指槽中为 '+identify(f)+'，有效指令继续推进');
        cpuText(key+'Why','第 '+now+' 拍，'+events.join('。')+'。');
      });
      cpuStats(key+'Data',branch?[['有效指令',sim.retired.length],['冲刷',taken?2:0],['总周期',sim.cycles],['选词',taken?'茶':'水']]:
        [['D 保持',sim.holds],['取指受阻',sim.blocked],['总周期',sim.cycles],['CPI',(sim.cycles/6).toFixed(2)]]);
    }
    cpuControls(Object.keys(controls),build);
  }
  attach(false);attach(true);

  let answer='';
  function forward(){
    const kind=$('fwNear').value;
    const right=kind==='sum'?'near':kind==='other'?'old':'wait';
    const hints={near:'最近的 S 已在上拍 X 末算好。取 127 加 1 得 128。',old:'较近的指令不写 S。取较远的 120 加 1 得 121。',wait:'较近的加载决定 S，但值还未到。等它完成后取 127 加 1 得 128。'};
    all('[data-fw]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.fw===answer));
    cpuText('fwPath','较远 S=120  →  '+({sum:'较近 S=127',load:'较近 S 未到',other:'较近写 R2'})[kind]+'  →  A3');
    cpuText('fwWhy',!answer?'先找最后一次定义 S 的指令，再选择操作。':(answer===right?'选择正确。':'再看一次写入次序。')+hints[right]);
  }
  const newTest=()=>{answer='';forward()};
  all('[data-fw]').forEach(b=>b.onclick=()=>{answer=b.dataset.fw;forward()});
  cpuControls(['fwNear'],newTest);cpuPick('fwReset',{fwNear:'sum'},newTest);

  function time(){
    const c=cpuVal('timeCase'),t=cpuVal('timeInput'),ps=c*t;
    cpuText('timePeriod',t);
    cpuStats('timeData',[['新 CPI',(c/6).toFixed(3)],['新 IPC',(6/c).toFixed(3)],['新用时',ps+' ps'],['基线 / 新用时',(4000/ps).toFixed(3)+'×']]);
    cpuText('timeWhy','临界周期为 4000 ÷ '+c+' ≈ '+(4000/c).toFixed(2)+' ps。'+(ps===4000?'两者用时相同。':'新方案'+(ps>4000?'多花 ':'节省 ')+Math.abs(ps-4000)+' ps。'));
  }
  cpuControls(['timeCase','timeInput'],time);
  cpuPick('timeReset',{timeCase:13,timeInput:280},time);
}
