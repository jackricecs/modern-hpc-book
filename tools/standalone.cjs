const fs=require('node:fs'),path=require('node:path');
const file=path.resolve(process.argv[2]||'modern-hpc-book.html');
process.chdir(path.join(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8');
const data=(type,p)=>'data:'+type+';base64,'+fs.readFileSync(p).toString('base64');
const css=read('assets/katex/katex.min.css')
  .replace(/src:url\((fonts\/[^)]+\.woff2)\)[^}]+/g,(_,font)=>
    'src:url('+data('font/woff2','assets/katex/'+font)+') format("woff2")');
if(css.includes('url(fonts/'))throw Error('external font');
const html=read('index.html')
  .replace('<link rel="stylesheet" href="assets/katex/katex.min.css">',()=>'<style>/*\n'+read('assets/katex/LICENSE')+'*/\n'+css+'</style>')
  .replace('<link rel="stylesheet" href="assets/book.css">',()=>'<style>'+read('assets/book.css')+'</style>')
  .replace(/<script src="(assets\/\w+\.js)"><\/script>/g,(_,file)=>'<script>'+read(file)+'</script>')
  .replace(/href="((?:examples|results)\/[^"]+|README.md)"(?: download)?/g,(_,p)=>
    'href="'+data('text/plain;charset=utf-8',p)+'" download="'+path.basename(p)+'"');
if(/<script src=|<link rel="stylesheet"|href="(?:examples|results)\//.test(html))
  throw Error('standalone reader still references local resources');
fs.writeFileSync(file,html);
