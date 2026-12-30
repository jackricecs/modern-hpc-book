'use strict';
// Chapter 6. One immutable row per combinational level.
function gpLayers(a,b,cin=0) {
  const layers=[Array.from({length:8},(_,i)=>({lo:i,g:((a&b)>>i)&1,p:((a^b)>>i)&1}))];
  for(const gap of [1,2,4]){
    const prev=layers.at(-1);
    layers.push(prev.map((high,i)=>{
      if(i<gap)return high;
      const low=prev[i-gap];
      return {lo:low.lo,g:high.g|(high.p&low.g),p:high.p&low.p};
    }));
  }
  const carry=layers.at(-1).reduce((bits,r,i)=>bits|((r.g|(r.p&cin))<<i),0);
  return {layers,carry,sum:(a^b)^((carry<<1)|cin)};
}

function boothTrace(a,b) {
  const terms=Array.from({length:4},(_,j)=>{
    const code=(((b&255)<<1)>>(2*j))&7;
    const digit=[0,1,1,2,-2,-1,-1,0][code];
    const term=a*digit*4**j;
    return {code,digit,term,word:term&65535};
  });
  const levels=[terms.map(r=>r.word)];
  for(let i=0;i<2;i++){
    const [x,y,z,...rest]=levels[i];
    levels.push([x^y^z,(((x&y)|((x^y)&z))<<1)&65535,...rest]);
  }
  const word=(levels[2][0]+levels[2][1])&65535;
  return {terms,levels,word,product:word>=32768?word-65536:word};
}

function alu8(a,b,subtract) {
  const y=subtract?255-b:b;
  const {sum,carry}=gpLayers(a,y,Number(subtract));
  const c=carry>>7, v=c^((carry>>6)&1), n=(sum>>7)&1;
  return {y,c,v,n,z:Number(!(sum&255)),low:sum&255};
}

// Chapter 7. Exactly three RV32IM operations, with an explicit unknown case.
function decodeRv(word) {
  const opcode=word&127, f3=(word>>>12)&7, f7=word>>>25;
  const rd=(word>>>7)&31, rs1=(word>>>15)&31, rs2=(word>>>20)&31;
  const offset=word>>20;
  const op=opcode===0x33&&f3===0&&f7<2?(f7?'MUL':'ADD'):opcode===3&&f3===2?'LW':'?';
  const fields=op==='LW'?[['imm',12],['rs1',5]]:[['funct7',7],['rs2',5],['rs1',5]];
  fields.push(['funct3',3],['rd',5],['opcode',7]);
  return {op,rd,rs1,rs2,offset,fields};
}

// Chapter 8. Indices identify instructions, not the operations they encode.
function fiveStage({order='pairs',bypass=true,shared=false,taken=true}={}) {
  const program=order==='pairs'?[1,-1,2,-2,3,-3]:order==='early'?[1,2,-1,3,-2,-3]:['A','B','N1','N2','J'];
  const label=program.map(x=>typeof x==='string'?x:x>0?'L'+x:'A'+(-x));
  const needs=(q,p)=>program[q]<0 && (program[p]===-program[q]||program[p]<0);
  const frames=[],retired=[];
  let f=null,d=null,x=null,m=null,w=null,pc=0,holds=0,blocked=0;
  while(pc<program.length||[f,d,x,m,w].some(s=>s!==null)){
    const denied=f===null&&pc<program.length&&shared&&program[m]>0;
    if(denied)blocked++;
    else if(f===null&&pc<program.length)f=pc++;
    if(w!==null)retired.push(w);
    const waiting=(bypass?(program[x]>0?[x]:[]):[x,m]).filter(i=>needs(d,i));
    const hold=waiting.length>0;
    if(hold)holds++;
    const flush=program[x]==='B'&&taken;
    const stages=[f,d,x,m,w];
    frames.push({stages,denied,hold,waiting,flush,retired:retired.length});
    w=m;m=x;x=hold||flush?null:d;
    if(flush){d=f=null;pc=4}
    else if(!hold){d=f;f=null}
  }
  return {label,frames,retired,holds,blocked,cycles:frames.length};
}

// Chapter 10. Synchronous trace, update after every prediction.
function predictTrace(stream,kind='pc',seed=1,layout='single') {
  const table=Array(4).fill(seed);
  let history=0, misses=0;
  return Array.from(stream,(actual,i)=>{
    const pc=0x100+((i%2&&layout!=='single')?(layout==='alias'?16:4):0);
    const slot=((pc>>2)^(kind==='gshare'?history:0))&3;
    const before=table[slot], old=history;
    const guess=kind==='always'?'T':kind==='never'?'N':before>=2?'T':'N';
    if(guess!==actual)misses++;
    if(kind==='bit')table[slot]=actual==='T'?3:0;
    else if(kind==='pc'||kind==='gshare')table[slot]=Math.min(3,Math.max(0,before+(actual==='T'?1:-1)));
    history=((history<<1)|Number(actual==='T'))&3;
    return {pc,slot,old,before,guess,actual,after:table[slot],misses,history};
  });
}
