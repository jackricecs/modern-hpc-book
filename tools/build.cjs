const fs=require('node:fs');
process.chdir(require('node:path').join(__dirname,'..'));
const katex=require('../assets/katex/katex.min.js');
const appendix=require('./appendix.cjs');
const read=p=>fs.readFileSync(p,'utf8').replace(/\r/g,'').trim();
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const parts=[];
for(const line of read('docs/OUTLINE.md').split('\n')){
  if(line.startsWith('## ')){
    const [,id,title]=line.match(/^## (\S+) (.+)/);
    parts.push({id,title,items:[]});
  }else if(line.startsWith('问题　')){
    parts.at(-1).question=line.slice(3);
  }else if(line.includes('｜')){
    const [,id,title,topics]=line.match(/^(\S+) (.+?)｜(.+)/);
    parts.at(-1).items.push({id,title,topics});
  }else if(line.startsWith('★ '))parts.at(-1).project=line.slice(2);
}
if(parts.length!==13 || !parts.every((p,i)=>i===12?p.items.length===6:p.items.length===(i===0?8:5) && p.question && p.project))throw Error('outline');
const source=path=>read(path).split('\n').map(l=>{
  if(l.trim().startsWith('//'))return '<span class="comment">'+esc(l)+'</span>';
  return esc(l).replace(/\b(constexpr|return|static_assert|for|unsigned|template|bool|auto|if|int|void|using|struct|const|int64_t|uint32_t|char|false|true|include)\b/g,'<span class="kw">$1</span>');
}).join('\n');
let num=0;
const body=[['01','01-lab'],['02','02-lab'],['02A'],['02B'],['02C'],['03','03-lab'],['04','04-lab'],['05','05-lab']].map(names=>{
 const id=names[0];
 const content=names.map(name=>read('chapters/'+name+'.html')).join('\n');
 return '<article id="ch'+id+'" data-chapter="'+id+'"'+(id==='01'?'':' hidden')+'>\n'+content+'\n</article>';
}).join('\n')
 .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>|\$\$([\s\S]*?)\$\$|\$([^$\n]+?)\$/g,(_,d,i)=>{
   if(_.startsWith('<pre'))return _;
   num++;
   return katex.renderToString((d||i).replaceAll('&lt;','<').replaceAll('&gt;','>'),{displayMode:!!d,throwOnError:true});
 })
 .replace(/@@EXAMPLE:([\w]+\.(?:s|cpp))@@/g,(_,file)=>file.endsWith('.s')?esc(read('examples/'+file)):source('examples/'+file))
 .replace(/@@RESULT:([\w]+\.(?:s|txt))@@/g,(_,file)=>esc(read('results/'+file)))
 .replace('@@CPP@@',()=>source('examples/adder.cpp'))
 .replace('@@FLOAT_CPP@@',()=>source('examples/float32.cpp'))
 .replace('@@FLOAT_OUT@@',()=>esc(read('results/float32.txt')))
 .replace('@@FLOAT_ASM@@',()=>esc(read('results/float32.s')))
 .replace('@@CHECKED@@',()=>esc(read('examples/checked.cpp')))
 .replace('@@COUT@@',()=>esc(read('results/checked.txt')))
 .replace('@@CASM@@',()=>esc(read('results/checked.s')))
 .replace('@@OUTPUT@@',esc(read('results/adder.txt')))
 .replace('@@ASM@@',esc(read('results/native.s').split('\n').filter(l=>/^add_native:|^\s+(lea|ret)\b/.test(l)).join('\n')));
const sections=[...body.matchAll(/<section id="(.*?)">\s*<h2>(.*?)<\/h2>/g)];
const pages=body.replace(/<article id="ch(\d+[A-Z]?)"[\s\S]*?<\/article>/g,
  (article,id)=>appendix(id,article,read('chapters/'+id+'-code.md')));
const html=read('tools/reader.html').replace('@@CHAPTER@@',()=>pages)
 .replace('@@COMMANDS@@',()=>JSON.stringify(require('./commands.cjs')).replaceAll('<','\\u003c'))
 .replace('@@GUIDE@@',()=>JSON.stringify(read('docs/GUIDE.md')).replaceAll('<','\\u003c'))
 .replace('@@PARTS@@',()=>JSON.stringify(parts).replaceAll('<','\\u003c'));
fs.writeFileSync('index.html',html+'\n');
console.log(parts.length-1,'parts,',sections.length,'sections,',num,'formulae');
