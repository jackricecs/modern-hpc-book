const commands=require('./commands.cjs');
const titles={
  '06':['从进位摘要到带符号的乘积','先跟踪<a href="#gp-source">三层前缀网络</a>，再看<a href="#booth-source">四行部分积</a>怎样经过<a href="#csa-source">两次压缩</a>。'],
  '07':['同一步打分，三份目标代码','比较<a href="#isa-win">x86-64</a>、<a href="#isa-a64">AArch64</a> 和 <a href="#isa-rv">RV64</a> 的输出，再<a href="#rv-decode">拆开指令字段</a>。'],
  '08':['五级流水线的每次时钟更新','从<a href="#pipe-hazard">依赖关系</a>读到<a href="#pipe-shift">插入气泡</a>，最后核对<a href="#pipe-results">四种执行时序</a>。'],
  '09':['从一条依赖链到四条独立链','对照<a href="#chain-serial">串行</a>与<a href="#chain-parallel">交错</a>更新，沿<a href="#asm-serial">寄存器依赖</a>读到<a href="#chain-raw">九对计时</a>。'],
  '10':['从方向预测到乱序提交','追踪<a href="#predict-index">计数器</a>、<a href="#ooo-dispatch">版本分配</a>和<a href="#ooo-write">猜错后的恢复</a>，在<a href="#ooo-trace">默认轨迹</a>找到两次 I9。'],
  '05':['从 BF16 舍入到 MXFP4 打包','先跟踪 <a href="#bf-round">中点取偶</a>和<a href="#bf-asm">进位标志</a>，再把 <a href="#mx-encode">E2M1 编码</a>装进<a href="#mx-pack">十七字节的块</a>。'],
  '04':['位图调度与日志压缩','从 <a href="#word-mask">最后一个字的掩码</a> 读到 <a href="#word-swar">分组计数</a>，再对照 <a href="#ids-get">变长解码</a> 和 <a href="#bucket-asm">常数除法汇编</a>。'],
  '03':['求和误差与稳定计算','从 <a href="#step-source">Kahan 的四条语句</a> 读到 <a href="#step-asm">寄存器里的补偿量</a>，或直接看 <a href="#stats-source">在线方差</a>。'],
  '02A':['像素换色与音频采样','先看 <a href="#asm-swap">交换两个通道</a>，再对照 <a href="#asm-pcm">有符号采样</a>。'],
  '02B':['在缓冲区中寻找换行','从 <a href="#asm-scan">边界检查</a> 读到 <a href="#scan-check">逐段验证</a>。'],
  '02C':['从函数调用到日志文件','从 <a href="#asm-save">保存寄存器</a> 进入 <a href="#asm-call">逐行扫描</a>，最后看 <a href="#cut-write">文件写入</a>。'],
  '01':['整数加法与溢出','从 <a href="#ripple">127 + 1 的进位</a> 读起，看 <a href="#flags-asm">两条汇编指令如何区分 CF 和 OF</a>。'],
  '02':['浮点编解码与舍入','从 <a href="#split">拆解 −13.25</a> 读起，跟着 <a href="#round-shift">中点取偶</a> 走到 <a href="#encode">32 位编码</a>。']
};
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const prose=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>');
function highlight(line){
  return esc(line).replace(/\/\/.*|"[^"]*"|\b(?:using|return|bool|const|constexpr|extern|static_assert|auto|struct|if|else|for|void|volatile|int|char|unsigned|long|float|double|template|include|true|false|nullptr|u?int\d+_t|U|Wide|Word|Bit|Fields)\b|\b(?:0x[\da-fA-F]+|\d+)[uU]?\b/g,
    token=>'<span class="'+(token.startsWith('//')?'comment':token.startsWith('"')?'literal':/^\d/.test(token)?'number':'kw')+'">'+token+'</span>');
}
module.exports=function appendix(id,body,notes){
  // Use the text of each original block, keeping its line numbers even across blank lines.
  const blocks=new Map();
  for(const [,key,html] of body.matchAll(/<pre[^>]*><code id="([\w-]+)">([\s\S]*?)<\/code><\/pre>/g)){
    if(key==='commands'){
      for(const [tool,[,code]] of Object.entries(commands))blocks.set('commands-'+tool,code);
    }else blocks.set(key,html.replace(/<\/?span[^>]*>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'));
  }
  const first=new Map(),sections=[];
  let key,label,group;
  for(const line of notes.split('\n').filter(Boolean)){
    if(line.startsWith('# ')){
      [,key,label]=line.match(/^# (\S+) (.+)$/);
      if(!blocks.has(key))throw Error('Unknown code block '+key);
      group=null;
    }else if(line.startsWith('## ')){
      const [,slug,name]=line.match(/^## (\S+) (.+)$/);
      if(!first.has(key))first.set(key,slug);
      group={key,label,slug,name,rows:[]};
      sections.push(group);
    }else if(line.startsWith('> '))group.intro=prose(line.slice(2));
    else{
      const [,n,note]=line.match(/^(\d+) (.+)$/);
      group.rows.push({n:Number(n),note:prose(note)});
    }
  }
  for(const [key,code] of blocks){
    const lines=code.split('\n');
    const rows=sections.filter(s=>s.key===key).flatMap(s=>s.rows);
    const expected=lines.flatMap((line,i)=>line.trim()?[i+1]:[]);
    if(rows.map(r=>r.n).join()!==expected.join())throw Error('Check line coverage in '+key);
    for(const row of rows)row.code=lines[row.n-1];
  }
  body=body.replace(/(<div class="codebar">[^\n]+<\/div>\s*)?(<pre[^>]*><code id="([\w-]+)">[\s\S]*?<\/code><\/pre>)/g,(_,bar,pre,key)=>{
    const slug=first.get(key==='commands'?'commands-zig':key);
    const link='<a class="read-link" id="read-'+key+'" href="#'+slug+'">逐行解读 <span aria-hidden="true">→</span></a>';
    pre=pre.replace('<pre','<pre id="block-'+key+'"');
    return bar?bar.replace('<button',link+'<button')+pre:pre+'\n'+link;
  });
  const [title,lead]=titles[id];
  const groups=sections.map(({key,label,slug,name,intro,rows})=>{
    const range=rows.length===1?rows[0].n:rows[0].n+'–'+rows.at(-1).n;
    const source=key.startsWith('commands-')?'commands':key;
    const code=/\.cpp$|习题/.test(label);
    return `<section class="walk" id="${slug}" data-block="${source}" data-label="${label}" data-range="${range}"${key.startsWith('commands-')?' data-compiler="'+key.slice(9)+'"':''}>
<div class="walk-meta"><b>${label}</b> <span>L${range}</span></div>
<h2>${esc(name)}</h2>
<p>${intro}</p>
<div class="listing">
${rows.map(({n,note,code:line})=>{
      const anchor=key+'-L'+n;
      return `<div class="pair" id="${anchor}"><div class="line"><a href="#${anchor}" aria-label="定位第 ${n} 行">${n}</a><code>${code?highlight(line):esc(line)}</code></div><div class="annotation">${note}</div></div>`;
    }).join('\n')}
</div></section>`;
  }).join('\n');
  return body+`
<article class="appendix" id="code${id}" data-chapter="${id}" hidden>
<header class="hero"><div class="eyebrow"><b>CHAPTER ${id}</b><i></i>本章附录 · 代码逐行解读</div>
<h1>${title}</h1><p>${lead} 点击行号可高亮该行并定位到它的解读。</p></header>
<div class="walk-tools"><a href="#ch${id}">← 第 ${id} 章</a>
<select aria-label="跳到代码段">${sections.map(s=>'<option value="'+s.slug+'">'+s.label+' · '+s.name+'</option>').join('')}</select>
<button type="button" aria-pressed="false">只看代码</button>
<a class="origin" href="#ch${id}">回到原文 ↗</a></div>
${groups}
<footer><a href="#code${id}">↑ 附录开头</a><a href="#ch${id}">返回第 ${id} 章 →</a></footer></article>`;
};
