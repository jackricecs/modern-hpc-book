// Included only in a temporary browser test page created by tools/test.cjs.
(async()=>{
 const previewLab=location.hash==='#lab';
 const check=(x,msg)=>{if(!x)throw Error(msg)};
 const click=id=>$(id).click();
 try{
  await document.fonts.ready;
  check(document.documentElement.scrollWidth<=innerWidth+1,'horizontal overflow');
  check(all('#tree button').length===66,'66 entries');
  check(all('.katex-display').length>=15 && !all('.katex-error').length,'math');
  check(getComputedStyle(document.querySelector('.katex')).fontFamily.includes('KaTeX'),'formula font');
  $('weights').firstChild.click();check($('signed').textContent==='0','toggle');
  click('restore');check($('signed').textContent==='-128','restore');
  click('find');$('query').value='Highway';$('query').oninput();
  document.querySelector('#hits [data-open="25"]').click();
  check($('pane').textContent.includes('Rebind'),'search hit');
  click('backlist');check(all('#pane .result').length===66,'outline');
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
  await navigate(()=>jump('top'));
  document.title='TEST_PASS';
  if(previewLab){for(let i=0;i<4;i++)click('step');$('lab').scrollIntoView()}
  else scrollTo(0,0);
 }catch(e){document.title='TEST_FAIL '+e.message}
})();
