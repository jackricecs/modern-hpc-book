// Included only in a temporary browser test page created by tools/test.cjs.
(async()=>{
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
  document.title='TEST_PASS';
  if(location.hash==='#lab'){for(let i=0;i<4;i++)click('step');$('lab').scrollIntoView()}
  else scrollTo(0,0);
 }catch(e){document.title='TEST_FAIL '+e.message}
})();
