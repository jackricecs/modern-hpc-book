const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
process.chdir(require('node:path').join(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8');
const js=read('assets/book.js');
new vm.Script(js);
const trace=vm.runInNewContext('('+js.slice(js.indexOf('function trace('),js.indexOf('let n=8'))+')');
function verify(n,a,b){
 const rows=trace(n,a,b);
 for(let k=1;k<=n;k++){
  const m=2**k, x=a%m,y=b%m,r=rows[k-1],d=u=>u>=m/2?u-m:u;
  assert.equal(r.sum,(x+y)%m);assert.equal(r.o,+(x+y>=m));
  assert.equal(r.c^r.o,+(d(x)+d(y)< -m/2||d(x)+d(y)>=m/2));
 }
}
for(let a=0;a<256;a++)for(let b=0;b<256;b++)verify(8,a,b);
for(const n of [4,16,32]){
 const m=2**n,edges=[0,1,m/2-1,m/2,m-2,m-1];
 for(const a of edges)for(const b of edges)verify(n,a,b);
}
const fp=read('assets/float32.js');
const {unpack,floatWord,adjacent,roundCounter}=vm.runInNewContext(
  fp.slice(0,fp.indexOf('function initFloats'))+'({unpack,floatWord,adjacent,roundCounter})');
const view=new DataView(new ArrayBuffer(4));
for(let E=0;E<256;E++)for(const f of [0,1,0x3fffff,0x400000,0x7fffff])for(const s of [0,1]){
 const w=s*2**31+E*2**23+f;
 view.setUint32(0,w);
 const x=view.getFloat32(0);
 assert.equal(unpack(w).value,x);
 if(!Number.isNaN(x))assert.equal(floatWord(x),w);
 for(const dir of [-1,1]){
   const next=adjacent(w,dir);
   if(Number.isNaN(x)||x===dir*Infinity)assert.equal(next,null);
   else {
     assert((unpack(next).value-x)*dir>0);
     if(x!==0)assert.equal(adjacent(next,-dir),w);
   }
 }
}
for(let offset=-2;offset<=6;offset+=0.5)for(const neg of [true,false]){
 const x=(neg?-1:1)*(2**24+offset),step=offset<0?1:2;
 for(const [mode,y] of Object.entries({nearest:Math.fround(x),up:Math.ceil(x/step)*step,
   down:Math.floor(x/step)*step,zero:Math.trunc(x/step)*step})){
   assert.equal(roundCounter(offset,neg,mode).result,y);
 }
}
const numerical=vm.runInNewContext(read('assets/stability.js')+'\n({fourTerms,compensationTrace,pathGap,varianceDemo,repeatedSum})',{Math});
for(const [e,want] of [[23,[2,2,2]],[24,[1,1,2]],[25,[1,0,1]]]){
 const a=numerical.fourTerms(e,'mixed');
 assert.deepEqual([a.serial,a.tree,a.kahan],want);
 assert.equal(numerical.fourTerms(e,'cancel').tree,2);
}
const comp=numerical.compensationTrace([2**25,1,-(2**25),1]);
assert.equal(comp[1].c,-1);
assert.equal(comp[2].y,-(2**25));
const gap=numerical.pathGap(12);
assert.equal(gap.direct,0);
assert.equal(gap.stable,2**-25);
assert(gap.errors[1]<=2**-26);
const sensor=numerical.varianceDemo(9,64);
assert.equal(sensor.raw,0);
assert.equal(sensor.online,2.5);
assert.equal(sensor.twoPass,2.5);
assert.equal(numerical.varianceDemo(9,32).online,0);
for(const x of [1,0.1]){
 const advance=numerical.repeatedSum(x);
 advance(43);
 const s=advance(99957);
 assert.deepEqual(s,numerical.repeatedSum(x)(100000));
 assert.equal(s.wide,s.stored);
 assert.equal(s.kahan,Math.fround(s.stored));
}
const bitops=vm.runInNewContext(read('assets/bitops.js')+'\n({nodeWord,swarByte,carryDepth,swap565,trialDiv,encodeId,readIds})');
assert.equal(bitops.nodeWord(55,8,false).extra,26);
assert.deepEqual([...bitops.nodeWord(55,0,true).ids],[67]);
for(let x=0;x<256;x++){
 assert.equal(bitops.swarByte(x)[3],x.toString(2).split('1').length-1);
 assert.equal(bitops.carryDepth(x),x.toString(2).match(/1*$/)[0].length);
}
for(let p=0;p<65536;p++){
 const q=bitops.swap565(p);
 assert.equal(q%32,p>>>11);
 assert.equal(q>>>11,p%32);
 assert.equal(q&2016,p&2016);
 assert.equal(bitops.swap565(q),p);
}
assert.deepEqual([16,17,18,19].map(s=>bitops.trialDiv(s).first),[16389,16389,43699,-1]);
for(const n of [0,1,127,128,150,16383,16384,2**28-1,2**28,0xffffffff]){
 const bytes=bitops.encodeId(n),r=bitops.readIds(bytes,1,true);
 assert.equal(r.error,'');
 assert.equal(r.rows[0].id,n);
 assert.equal(bytes.length,Math.max(1,Math.ceil(n.toString(2).length/7)));
 assert.equal((BigInt(n)*3435973837n)>>35n,BigInt(n)/10n);
}
const payload=[192,132,61,1,150,1,0];
assert.deepEqual(Array.from(bitops.readIds(payload,4,true).rows,r=>r.id),[1000000,1000001,1000151,1000151]);
for(const [buf,n] of [[[128],1],[[128,0],1],[[255,255,255,255,16],1],[[255,255,255,255,15,1],2],[payload.slice(0,-1),4]]){
 assert(bitops.readIds(buf,n,true).error);
}
const lp=vm.runInNewContext(read('assets/precision.js')+'\n({lpRound,lpDecode,lpWeights,lpAffine,lpDot,lpSimulation,lpModes,lpSample})');
const Q=lp.lpRound;
for(const [f,total,special] of [['E2M1',16,0],['E4M3',256,2],['E5M2',256,8]]){
 let missing=0;
 for(let code=0;code<total;code++){
   const v=lp.lpDecode(code,f).value;
   if(!Number.isFinite(v)){missing++;continue}
   assert.equal(Q(v,f),v);
   if(code>=total/2)continue;
   const next=lp.lpDecode(code+1,f).value;
   if(Number.isFinite(next)&&next>v)assert.equal(Q((v+next)/2,f),code%2?next:v);
 }
 assert.equal(missing,special);
}
for(let h=0;h<65536;h++){
 view.setUint32(0,h*65536);
 const x=view.getFloat32(0);
 assert.equal(Q(x,'BF16'),x);
 if(!Number.isFinite(x))continue;
 for(const l of [0x7fff,0x8000,0x8001]){
   view.setUint32(0,h*65536+l);
   const a=view.getFloat32(0);
   view.setUint32(0,(h+Number(l>32768||(l===32768&&h%2===1)))*65536);
   assert.equal(Q(a,'BF16'),view.getFloat32(0));
 }
}
for(const [x,y] of [[65519,65504],[65520,Infinity],[2**-25,0],[2**-24,2**-24],[-(2**-25),-0]])assert.equal(Q(x,'FP16'),y);
assert.equal(lp.lpWeights('BF16',12,16).findIndex(r=>r.c!==1),9);
assert.equal(lp.lpDot('input','TF32',12).at(-1).wide,0);
assert.equal(lp.lpDot('sum','TF32',12).at(-1).wide,2**-12);
assert.equal(lp.lpAffine(1.25,4,-3,.25).q,2);
assert.equal(lp.lpAffine(.125,4,1,.25).q,1);
const sim=(xs,i)=>lp.lpSimulation(xs,lp.lpModes[i]);
const initial=lp.lpSample();
for(const [i,lost,bytes] of [[0,0,128],[1,0,64],[2,0,64],[3,16,32],[4,63,36],[5,31,40],[6,31,34],[7,15,40]]){
 const s=sim(initial,i);
 assert.equal(s.lost,lost);assert.equal(s.bytes,bytes);
 assert.equal(sim(Array(64).fill(0),i).rmse,0);
}
assert.equal(sim(initial,6).rmse,Math.sqrt(14/64));
for(const [i,want] of [[8,30],[40,62]]){
 const x=initial.slice();x[i]=32;
 assert.equal(sim(x,6).lost,want);
}
require('../tests/cpu.cjs');
const html=read('index.html');
const {pixelFrames,scanFrames,stackFrames}=vm.runInNewContext(
  read('assets/assembly.js')+'\n({pixelFrames,scanFrames,stackFrames})');
for(const i of [0,1]){
 const frames=pixelFrames(i),expected=frames[0].bytes.slice(),j=i*4;
 [expected[j],expected[j+2]]=[expected[j+2],expected[j]];
 assert.deepEqual(frames.at(-1).bytes,expected);
}
for(const str of ['','\n','ok','A\nBC\nX','A\0B\r\nC\n','猫\n','\n\n','hi\n']){
 const bytes=Array.from(Buffer.from(str)),scan=scanFrames(bytes),stack=stackFrames(bytes);
 assert.equal(scan.at(-1).regs.RAX,bytes.includes(10)?bytes.indexOf(10):bytes.length);
 assert(scan.filter(f=>f.line===9).every(f=>f.at<bytes.length));
 assert.equal(stack.at(-1).regs.RAX,bytes.lastIndexOf(10)+1);
 assert.equal(stack.at(-1).regs.RSP,'0x1000');
 for(const f of stack.filter(f=>f.line===21))assert.equal(f.regs.RSP,'0x0FB8');
}
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'duplicate id');
assert(!html.includes('@@'));
for(const [,link] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 if(link.startsWith('#'))assert(html.includes('id="'+link.slice(1)+'"'),link);
 else if(!link.startsWith('https:'))assert(fs.existsSync(link),link);
}
console.log('PASS integer arithmetic, binary32, assembly traces, stability experiments, bit algorithms, low precision, links and anchors');
if(process.argv.includes('--browser'))fs.writeFileSync('test-reader.html',html.replace('</body>','<script src="tests/reader.js"></script></body>'));
