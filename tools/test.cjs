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
const html=read('index.html');
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'duplicate id');
assert(!html.includes('@@'));
for(const [,link] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 if(link.startsWith('#'))assert(html.includes('id="'+link.slice(1)+'"'),link);
 else if(!link.startsWith('https:'))assert(fs.existsSync(link),link);
}
console.log('PASS integer arithmetic, binary32 fields, neighbors, rounding modes, links and anchors');
if(process.argv.includes('--browser'))fs.writeFileSync('test-reader.html',html.replace('</body>','<script src="tests/reader.js"></script></body>'));
