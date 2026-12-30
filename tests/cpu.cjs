'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8').replace(/\r/g,'').trim();
const scripts=['cpu','ooo','cpulabs','pipeline','corelabs','prediction'].map(n=>read('assets/'+n+'.js'));
const {gpLayers,alu8,boothTrace,decodeRv,fiveStage,portSchedule,predictTrace,taggedExample,choiceCosts,runCore,coreCsv}=
  vm.runInNewContext(scripts.join('\n')+'\n({gpLayers,alu8,boothTrace,decodeRv,fiveStage,portSchedule,predictTrace,taggedExample,choiceCosts,runCore,coreCsv})');

const signed=x=>x<128?x:x-256;
for(let a=0;a<256;a++)for(let b=0;b<256;b++){
  for(let c=0;c<2;c++)assert.equal(gpLayers(a,b,c).sum,a+b+c);
  const sub=alu8(a,b,true);
  assert.equal(sub.low,(a-b)&255);
  assert.equal(!!sub.c,a>=b);
  assert.equal(!!(sub.n^sub.v),signed(a)<signed(b));
  assert.equal(!!sub.z,a===b);
  const product=boothTrace(signed(a),signed(b));
  assert.equal(product.product,signed(a)*signed(b)||0);
  for(const layer of product.levels)assert.equal(layer.reduce((s,x)=>s+x)&65535,product.word);
}
assert.equal(gpLayers(127,1).layers[2][6].lo,3);
assert.equal(gpLayers(255,0,1).carry,255);
for(let i=0;i<32768;i++){
  const d=i>>10,a=(i>>5)&31,b=i&31;
  const w=0x33|(d<<7)|(a<<15)|(b<<20);
  for(const [bits,op] of [[0,'ADD'],[1<<25,'MUL'],[1<<30,'?']]){
    const r=decodeRv(w|bits);
    assert.deepEqual([r.op,r.rd,r.rs1,r.rs2],[op,d,a,b]);
  }
}
for(let offset=-2048;offset<2048;offset++){
  const r=decodeRv(((offset<<20)|0x5a283)>>>0);
  assert.deepEqual([r.op,r.rd,r.rs1,r.offset],['LW',5,11,offset]);
}
for(const [order,bypass,shared,ticks,holds,blocked] of [
  ['pairs',0,0,16,6,0],['pairs',0,1,16,6,0],['pairs',1,0,13,3,0],['pairs',1,1,13,3,0],
  ['early',1,0,10,0,0],['early',1,1,12,0,2],['early',0,0,14,4,0],['early',0,1,14,3,2]
]){
  const r=fiveStage({order,bypass:!!bypass,shared:!!shared});
  assert.deepEqual([r.cycles,r.holds,r.blocked],[ticks,holds,blocked]);
  assert.deepEqual([...r.retired],[0,1,2,3,4,5]);
  for(const [i,f] of r.frames.entries()){
    const live=f.stages.filter(j=>j!==null);
    assert.equal(new Set(live).size,live.length);
    if(f.hold){
      const next=r.frames[i+1].stages;
      assert.equal(next[1],f.stages[1]);
      assert.equal(next[2],null);
    }
  }
}
for(const taken of [true,false]){
  const r=fiveStage({order:'branch',taken});
  assert.equal(r.cycles,9);
  assert.equal(r.frames[3].flush,taken);
  assert.deepEqual([...r.retired],taken?[0,1,4]:[0,1,2,3,4]);
}
for(let k=1;k<=4;k++)for(let l=1;l<=6;l++)for(const piped of [true,false]){
  const r=portSchedule(k,l,piped), gap=piped?1:l;
  for(let i=0;i<r.length;i++){
    assert.equal(r[i].end,r[i].start+l);
    assert.equal(r[i].start,Math.max(i?r[i-1].start+gap:0,i>=k?r[i-k].end:0));
  }
}
const samples=read('results/chains.txt').split('\n').slice(1,-1).map(r=>r.split(' ').map(Number));
const median=i=>samples.map(r=>r[i]).sort((a,b)=>a-b)[4];
assert.equal(samples.length,9);
assert.deepEqual([median(1),median(2)],[3437900,892900]);

for(const [s,pc,g] of [['TTTNTTTN',3,7],['TNTNTNTN',8,2],['TTNNTTNN',6,2],['NNNNNNNN',0,0]]){
  assert.equal(predictTrace(s,'pc').at(-1).misses,pc);
  assert.equal(predictTrace(s,'gshare').at(-1).misses,g);
  assert(read('results/predict.txt').includes(s+'  PC='+pc+'  gshare='+g));
}
for(let state=0;state<=3;state++)for(const outcome of ['T','N']){
  const r=predictTrace(outcome,'pc',state)[0];
  assert.equal(r.guess,state>=2?'T':'N');
  assert.equal(r.after,outcome==='T'?Math.min(3,state+1):Math.max(0,state-1));
}
assert.equal(predictTrace('TNTNTNTN','pc',1,'apart').at(-1).misses,1);
assert.equal(predictTrace('TNTNTNTN','pc',1,'alias').at(-1).misses,8);
for(const [h,provider,guess] of [[182,'8 位表','T'],[54,'4 位表','N'],[186,'2 位表','T'],[183,'基础表','N']])
  assert.deepEqual([...taggedExample(h).provider],[provider,guess]);
const equal=choiceCosts(.5,.25,12,3,3);
assert.equal(equal.both,equal.branch);
assert.equal(choiceCosts(.05,.1,12,20,1).threshold,19.05/12);
assert.equal(choiceCosts(.5,0,0,3,3).threshold,null);

for(const [options,cycles] of [[{},9],[{ordered:true},13],[{piped:false},13],[{width:1},11],[{capacity:2},17]]){
  const r=runCore({vote:false,latency:3,...options});
  assert.equal(r.cycles,cycles);assert.equal(r.score,128);
}
const timing=r=>[r.id+1,r.pc+1,r.d,r.x,r.w,r.c,r.flush];
const demo=runCore();
assert.deepEqual(Array.from(demo.rows,timing),
  read('results/ooo.txt').split('\n').slice(1,-2).map(s=>s.trim().split(/\s+/).map(Number)));
assert.equal(demo.frames[7].reg[10],-1);
assert.equal(demo.frames[7].map[10],19);
assert.equal(demo.frames[6].current[10],null);
assert.equal(demo.frames[7].current[10],100);
assert.equal(demo.frames[11].current[10],-1);
assert.equal(demo.frames[14].current[10],128);
assert.equal(demo.frames[14].reg[10],-1);
assert.equal(demo.frames[11].map[10],10);
assert.equal(demo.frames[11].map[7],16);
assert.equal(coreCsv(demo.rows).trim().split('\n').length,11);
assert.equal(coreCsv(demo.rows).trim().split('\n').at(-1),'10,9,A,16,9,20,12,13,14,15,0,128');
const arg=process.argv.indexOf('--native');
const native=arg===-1?null:require('node:child_process').execFileSync(
  require('node:path').resolve(process.argv[arg+1]),['--all'],{encoding:'utf8',timeout:20000}).trim().split(/\r?\n/);
let configs=0,commits=0,cursor=0,compared=0;
for(const water of [100,128,150])for(const width of [1,2])for(const capacity of [2,4,6,9])
for(const latency of [1,3,5])for(let mode=0;mode<8;mode++){
  const ordered=!!(mode&1),piped=!!(mode&2),taken=!!(mode&4);
  const {frames,rows,score,cycles}=runCore({water,width,capacity,latency,ordered,piped,taken});
  if(native){
    const label=['config',water,width,capacity,latency,mode].join(' ');
    assert.equal(native[cursor++],label);
    assert.equal(native[cursor++].trim().replace(/\s+/g,' '),'id pc D X W C F');
    for(const r of rows){
      const actual=native[cursor++].trim().split(/\s+/).map(Number);
      const expected=timing(r);
      for(const [i,key] of ['id','pc','D','X','W','C','F'].entries())
        assert.equal(actual[i],expected[i],label+', #'+(r.id+1)+' '+key+' (C++ vs JS)');
      assert.equal(actual.length,expected.length);
      compared++;
    }
    assert.equal(native[cursor++],'cycles='+cycles+' score='+score,label);
  }
  const retired=rows.filter(r=>r.c);
  assert.deepEqual(Array.from(retired,r=>r.pc),water<128?[0,1,2,3,4,5,6,8]:[0,1,2,3,4,5,6,7,8]);
  assert.equal(score,Math.max(128,water));
  assert.equal(frames.at(-1).entries.length,0);
  assert.equal(frames.at(-1).reg[10],score);
  const branch=rows.find(r=>r.op==='B');
  assert.equal(branch.value,Number(water<128));
  let nextM=0;
  for(const f of frames.slice(1)){
    assert(f.entries.length<=capacity);
    for(const [i,tag] of f.map.entries()){
      const writer=rows[tag-11];
      if(!writer)continue;
      assert(writer.d<=f.t&&(!writer.flush||writer.flush>f.t));
      assert.equal(f.current[i],writer.w&&writer.w<=f.t?writer.value:null);
    }
    const issued=rows.filter(r=>r.x===f.t);
    assert(issued.length<=width);
    assert(issued.filter(r=>r.op!=='M').length<=1);
    for(const r of issued.filter(r=>r.op==='M')){
      assert(f.t>=nextM);
      nextM=f.t+(piped?1:latency);
    }
    for(const field of ['d','c'])assert(rows.filter(r=>r[field]===f.t).length<=width);
  }
  let lastCommit=0;
  for(const r of rows){
    assert(!!r.c!==!!r.flush);
    if(r.flush){
      assert.equal(r.flush,branch.w);assert(r.id>branch.id);assert.notEqual(taken,water<128);
    }
    if(r.x){
      assert(r.x>r.d);
      for(const source of [r.a,r.b])if(source>=11){
        const producer=rows[source-11];
        assert(producer.w&&producer.w<=r.x);
        if(r.c)assert(producer.c);
      }
    }
    if(r.w)assert.equal(r.w,r.x+(r.op==='M'?latency:1));
    if(r.c){assert(r.w>0&&r.w<r.c&&r.c>=lastCommit);lastCommit=r.c;commits++}
  }
  configs++;
}
assert.equal(configs,576);assert.equal(commits,4992);
if(native){
  assert.deepEqual(native.slice(cursor),['PASS 576 configurations']);
  console.log('PASS C++ and browser agree on '+compared+' dynamic instructions in '+configs+' configurations');
}
console.log('PASS CPU logic, RV32IM, pipeline hazards, predictors, '+configs+' core configurations and '+commits+' commits');
