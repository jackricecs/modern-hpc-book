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
const html=read('index.html');
assert(!html.includes('@@'));
for(const [,link] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 if(link.startsWith('#'))assert(html.includes('id="'+link.slice(1)+'"'),link);
 else if(!link.startsWith('https:'))assert(fs.existsSync(link),link);
}
console.log('PASS JavaScript carry, sum and overflow at every step, local links and anchors');
if(process.argv.includes('--browser'))fs.writeFileSync('test-reader.html',html.replace('</body>','<script src="tests/reader.js"></script></body>'));
