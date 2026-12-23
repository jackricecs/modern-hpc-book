// Run from the repository root after building the Windows x64 examples.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const run=(name,...args)=>{
  const result=spawnSync(path.resolve('build',name+'.exe'),args);
  if(result.error)throw result.error;
  return result.status;
};
assert.equal(run('channels'),0);
assert.equal(run('find_lf'),0);
assert.equal(run('logcut'),2);
const dir=fs.mkdtempSync('build/logcut-');
const src=dir+'/sample.log',out=dir+'/complete.log';
assert.equal(run('logcut',src,out),3);
for(const sample of ['', 'partial','\n','OK\nX','A\r\nB\n','A\0x\nY','温度\n\n尾', 'x'.repeat(16777215)+'\n']){
  const bytes=Buffer.from(sample);
  fs.writeFileSync(src,bytes);
  assert.equal(run('logcut',src,out),0);
  assert.deepEqual(fs.readFileSync(out),bytes.subarray(0,bytes.lastIndexOf(10)+1));
  assert.equal(run('logcut',src,out),5);
  assert.deepEqual(fs.readFileSync(src),bytes);
  fs.unlinkSync(out);
}
fs.writeFileSync(src,Buffer.alloc(16777217));
assert.equal(run('logcut',src,out),4);
assert(!fs.existsSync(out));
fs.unlinkSync(src);
fs.rmdirSync(dir);
console.log('PASS channels, find_lf and logcut (8 snapshots, size limit, missing input, existing output)');
