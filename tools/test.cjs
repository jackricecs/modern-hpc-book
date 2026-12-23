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
console.log('PASS integer arithmetic, binary32, assembly traces, stability experiments, links and anchors');
if(process.argv.includes('--browser'))fs.writeFileSync('test-reader.html',html.replace('</body>','<script src="tests/reader.js"></script></body>'));
