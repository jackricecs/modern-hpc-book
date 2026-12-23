// Included only in a temporary browser test page created by tools/test.cjs.
(async()=>{
 const previewLab=location.hash==='#lab';
 const check=(x,msg)=>{if(!x)throw Error(msg)};
 const click=id=>$(id).click();
 try{
  await document.fonts.ready;
  check(document.documentElement.scrollWidth<=innerWidth+1,'horizontal overflow');
  check(all('#tree button').length===69,'69 entries');
  check(all('.katex-display').length>=15 && !all('.katex-error').length,'math');
  check(getComputedStyle(document.querySelector('.katex')).fontFamily.includes('KaTeX'),'formula font');
  $('weights').firstChild.click();check($('signed').textContent==='0','toggle');
  click('restore');check($('signed').textContent==='-128','restore');
  click('find');$('query').value='Highway';$('query').oninput();
  document.querySelector('#hits [data-open="25"]').click();
  check($('pane').textContent.includes('Rebind'),'search hit');
  click('backlist');check(all('#pane .result').length===69,'outline');
  click('close');click('guide');check($('pane').textContent.includes('v0.7'),'guide');click('close');
  click('theme');click('theme');click('font');click('font');click('font');click('font');
  for(const width of [4,8,16,32]){
   $('width').value=width;$('width').onchange();
   for(const j of [0,1,2,3]){
    setCase(j);
    for(let i=0;i<width;i++)click('step');
    check($('summary').textContent.includes(['CF = 0　OF = 1','CF = 1　OF = 0','CF = 1　OF = 1','CF = 0　OF = 0'][j]),'case '+j+' / '+width);
   }
  }
  $('a').value='4294967296';$('a').oninput();check($('play').disabled,'range validation');
  $('width').value=8;$('width').onchange();click('play');
  await new Promise(resolve=>setTimeout(resolve,800));
  click('play');check(done>=2&&!interval,'play pause');
  $('range').value=5;$('range').oninput();check(done===5,'slider');
  click('reset');check(done===0,'reset');
  const navigate=async action=>{
    const changed=new Promise(resolve=>addEventListener('hashchange',resolve,{once:true}));
    action();await changed;
  };
  await navigate(()=>document.querySelector('#tree [data-open="02"]').click());
  check(!$('ch02').hidden&&$('ch01').hidden&&$('toc').textContent.includes('2.9'),'chapter 2');
  check(document.documentElement.scrollWidth<=innerWidth+1,'float overflow');
  check($('roundExplanation').textContent.includes('16777216'),'tie even');
  $('offset').value=3;$('offset').oninput();
  check($('roundExplanation').textContent.includes('16777220'),'tie odd');
  click('roundReset');
  $('fpDecimal').value='-13.25';$('decimalForm').requestSubmit();
  check($('fpHex').value==='C1540000','encode');
  $('fpHex').value='00800000';$('hexForm').requestSubmit();click('previousFloat');
  check($('fpHex').value==='007FFFFF','normal boundary');
  $('fpHex').value='80000000';$('hexForm').requestSubmit();
  check($('fpDecimal').value==='-0','negative zero');
  $('fpBits').querySelector('button').click();
  check($('fpHex').value==='00000000','flip sign');
  $('fpHex').value='bad';$('hexForm').requestSubmit();
  check($('fpMessage').textContent.length,'bad input');
  document.querySelector('[data-word="3f800000"]').click();
  await navigate(()=>document.querySelector('#tree [data-open="01"]').click());
  click('find');$('query').value='round_shift';$('query').oninput();
  await navigate(()=>document.querySelector('#hits [data-jump="float-program"]').click());
  check(!$('ch02').hidden&&$('ch01').hidden,'cross chapter search');
  await navigate(()=>click('read-floatSource'));
  check(!$('code02').hidden&&$('ch02').hidden&&$('codeToc').textContent.includes('round_shift'),'chapter appendix');
  for(const id of ['source','checked','floatSource','channelsAsm','channelsCpp','lfAsm','lfCpp','prefixAsm','cutCpp','stabilityCpp','kahanAsm','telemetryCpp']){
    const lines=$(id).textContent.split('\n');
    check(all('[data-block="'+id+'"] .pair').length===lines.filter(l=>l.trim()).length,id+' coverage');
    lines.forEach((line,i)=>{
      if(!line.trim())return;
      const row=$(id+'-L'+(i+1));
      check(row.querySelector('code').textContent===line&&row.querySelector('.annotation').textContent,id+' line '+(i+1));
    });
  }
  check(document.documentElement.scrollWidth<=innerWidth+1,'appendix overflow');
  const tools=$('code02').querySelector('.walk-tools');
  const select=tools.querySelector('select');
  await navigate(()=>{select.value='round-shift';select.dispatchEvent(new Event('change'))});
  check($('codeToc').querySelector('.active').hash==='#round-shift','appendix navigation');
  tools.querySelector('button').click();
  check(!$('floatSource-L46').querySelector('.annotation').getClientRects().length,'code only');
  click('find');$('query').value='指数先少放';$('query').oninput();
  await navigate(()=>document.querySelector('#hits [data-jump="floatSource-L60"]').click());
  check($('floatSource-L60').querySelector('.annotation').getClientRects().length,'line search');
  await navigate(()=>tools.querySelector('.origin').click());
  check(!$('ch02').hidden&&$('block-floatSource').scrollTop>0&&$('block-floatSource').getBoundingClientRect().top>60,'source return');
  await navigate(()=>jump('ch01'));
  document.querySelector('[data-tool="gcc"]').click();
  await navigate(()=>click('read-commands'));
  check(!$('code01').hidden&&location.hash==='#run-gcc','selected compiler');
  check(document.documentElement.scrollWidth<=innerWidth+1,'command overflow');
  await navigate(()=>$('source-L26').querySelector('a').click());
  check($('source-L26').matches(':target'),'line link');
  await navigate(()=>jump('checked-ex'));
  await navigate(()=>$('code01').querySelector('.origin').click());
  check($('checkedEx').closest('details').open&&!$('ch01').hidden,'exercise return');
  document.querySelector('[data-tool="zig"]').click();
  await navigate(()=>document.querySelector('#tree [data-open="02A"]').click());
  check($('toc').textContent.includes('2A.3'),'assembly section labels');
  const pixel=$('pixelTrace');
  pixel.querySelector('.next').click();
  check(pixel.querySelector('.access').textContent==='100414','pixel address');
  await navigate(()=>pixel.querySelector('.asm-state a').click());
  check(!$('code02A').hidden&&location.hash==='#channelsAsm-L5','assembly explanation');
  await navigate(()=>jump('scan-lab'));
  const text=$('lfTrace').querySelector('textarea');
  text.value='猫\n';text.oninput();
  const end=id=>{
    const slider=$(id).querySelector('input[type=range]');
    slider.value=slider.max;slider.oninput();
    return $(id).querySelector('.asm-state').textContent;
  };
  check(end('lfTrace').includes('偏移 3'),'UTF-8 line boundary');
  await navigate(()=>jump('stack-lab'));
  check(end('stackTrace').includes('保留 5 字节'),'stack trace');
  click('cutSample');
  check(!$('cutDownload').disabled&&$('cutInfo').textContent.includes('舍弃 1 字节'),'local export');
  check(document.documentElement.scrollWidth<=innerWidth+1,'assembly overflow');
  await navigate(()=>document.querySelector('#tree [data-open="03"]').click());
  check(!$('ch03').hidden&&$('toc').textContent.includes('3.11'),'chapter 3');
  check(document.documentElement.scrollWidth<=innerWidth+1,'stability overflow');
  const tree=()=>$('sumTree').querySelector('.tree-root').textContent.trim();
  check(tree().endsWith('0'),'pair cancellation');
  $('sumOrder').value='cancel';$('sumOrder').onchange();
  check(tree().endsWith('2'),'regrouped sum');
  click('orderReset');
  $('gapExp').value=1;$('gapExp').oninput();
  check($('gapWhy').textContent.includes('大于 1'),'well separated');
  click('gapReset');check($('gapWhy').textContent.includes('舍回 1'),'lost square');
  click('compNext');check($('compWhy').textContent.includes('偏差为 0'),'compensation');
  $('noiseType').value='32';$('noiseType').onchange();
  check($('noiseWhy').textContent.includes('存储时'),'input noise lost');
  click('noiseReset');
  click('repeatRun');click('repeatRun');
  check($('repeatRun').textContent==='继续'&&$('repeatProgress').value>0,'pause reduction');
  click('repeatReset');
  await navigate(()=>click('read-stabilityCpp'));
  check(!$('code03').hidden&&location.hash==='#step-source','stability appendix');
  await navigate(()=>jump('step-asm'));
  await navigate(()=>$('code03').querySelector('.origin').click());
  check(!$('ch03').hidden&&location.hash==='#block-kahanAsm','return to assembly');
  await navigate(()=>jump('top'));
  document.title='TEST_PASS';
  if(previewLab){for(let i=0;i<4;i++)click('step');$('lab').scrollIntoView()}
  else scrollTo(0,0);
 }catch(e){document.title='TEST_FAIL '+e.message}
})();
