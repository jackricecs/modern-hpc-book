'use strict';
// Tiny register-only instruction set. The branch skips the water assignment.
const coreProgram = [
  ['M',6,0,1], ['A',7,7,6], ['M',6,2,3],
  ['A',7,7,6], ['M',6,4,5], ['A',7,7,6],
  ['B',-1,7,8], ['A',7,8,9], ['A',10,7,9]
];

function runCore({water=100, width=2, capacity=9, latency=5, ordered=false,
                  piped=true, taken=false, vote=true}={}) {
  const limit=vote?9:6;
  const values=[10,12,7,1,1,1,0,0,water,0,-1], reg=values.slice(), ref=reg.slice();
  const rows=[], rob=[], frames=[];
  let map=reg.map((_,i)=>i), checkpoint, pc=0, nextM=0, expected=0;
  const ready=tag=>tag<11 || !!rows[tag-11].w;
  const saveFrame=(t,events)=>frames.push({
    t,events,map:map.slice(),reg:reg.slice(),pc,
    current:map.map(tag=>ready(tag)?values[tag]:null),
    entries:rob.map(r=>({
      id:r.id,wait:[r.a,r.b].filter(tag=>!ready(tag)),
      state:r.w?'就绪':r.x?'执行':'等待',value:r.w?values[r.id+11]:null
    }))
  });
  saveFrame(0,['尚未分配指令。R6 暂存乘积，R7 从 0 开始累加。']);
  for(let t=1;pc<limit || rob.length;t++){
    const events=[];
    // C reads only results that were present at the end of the previous tick.
    for(let k=0;k<width && rob[0]?.w;k++){
      const r=rob.shift();
      if(r.pc!==expected)throw Error('提交路径与顺序执行不符');
      const [op,d,a,b]=coreProgram[r.pc];
      if(op==='B')expected=ref[a]>ref[b]?8:7;
      else{
        reg[d]=values[r.id+11];
        ref[d]=op==='M'?ref[a]*ref[b]:ref[a]+ref[b];
        if(reg[d]!==ref[d])throw Error('提交值与顺序执行不符');
        expected++;
      }
      r.c=t;
      events.push('C #'+(r.id+1)+(d<0?' 分支':' 写 R'+d+'='+reg[d]));
    }
    // W can wake an instruction in this cycle. A redirect kills younger work.
    let redirect=false;
    for(const r of rob){
      if(!r.x || r.x+(r.op==='M'?latency:1)!==t)continue;
      r.w=t;
      const a=values[r.a], b=values[r.b];
      r.value=values[11+r.id]=r.op==='M'?a*b:r.op==='A'?a+b:Number(a>b);
      if(r.op!=='B')events.push('W #'+(r.id+1)+' 产生 P'+(11+r.id)+'='+r.value);
      else{
        events.push('W #'+(r.id+1)+' 实际 '+(a>b?'T':'N')+'，预测'+((a>b)===taken?'正确':'错误'));
        if((a>b)!==taken){
          pc=a>b?8:7;
          map=checkpoint.slice();
          const dropped=rob.splice(rob.indexOf(r)+1);
          for(const q of dropped)q.flush=t;
          events.push((dropped.length?'撤销 '+dropped.map(q=>'#'+(q.id+1)).join('、'):'没有年轻指令')+'，恢复映射，下拍从 I'+(pc+1)+' 分配');
          redirect=true;
          break;
        }
      }
    }
    // X scans oldest first. One shared ADD/branch port, one MUL port.
    let busyA=false, issued=0;
    for(const r of rob){
      if(r.x)continue;
      const mul=r.op==='M';
      if(!ready(r.a)||!ready(r.b)||(mul?t<nextM:busyA)){
        if(ordered)break;
        continue;
      }
      r.x=t;
      if(mul)nextM=t+(piped?1:latency);
      else busyA=true;
      events.push('X #'+(r.id+1)+' 占用'+(mul?'乘法':'加法 / 分支')+'端口');
      if(++issued===width)break;
    }
    // D snapshots both operands *before* installing the new destination.
    for(let k=0;!redirect && k<width && pc<limit;k++){
      if(rob.length===capacity){events.push('ROB 已满，暂停分配');break}
      const [op,d,a,b]=coreProgram[pc], id=rows.length;
      const r={id,pc,op,dst:d,a:map[a],b:map[b],d:t,x:0,w:0,c:0,flush:0};
      if(op==='B')checkpoint=map.slice();
      else map[d]=11+id;
      rows.push(r);rob.push(r);
      events.push('D #'+(id+1)+' 取 I'+(pc+1)+(op==='B'?'，预测 '+(taken?'T':'N'):'，R'+d+' → P'+(11+id)));
      pc=op==='B'&&taken?8:pc+1;
    }
    saveFrame(t,events.length?events:['等待执行单元返回结果。']);
  }
  return {rows,frames,cycles:frames.length-1,score:reg[vote?10:7],reg};
}

function coreCsv(rows) {
  return ['id,pc,op,src_a,src_b,dst,D,X,W,C,F,value',...rows.map(r=>
    [r.id+1,r.pc+1,r.op,r.a,r.b,r.dst<0?'':11+r.id,r.d,r.x,r.w,r.c,r.flush,r.value??''].join(',')
  )].join('\r\n')+'\r\n';
}
