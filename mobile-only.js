(() => {
 const size=matchMedia('(max-width:760px) and (orientation:portrait)');
 const touch=matchMedia('(pointer:coarse)');
 const preview=new URLSearchParams(location.search).has('phone-preview');
 const phone=()=>size.matches&&(touch.matches||preview);
 let previewStyle;
 if(preview){previewStyle=document.createElement('link');previewStyle.rel='stylesheet';previewStyle.href='mobile-preview.css';document.head.append(previewStyle);}
 const panels=[...document.querySelectorAll('.recovery-panel,.sankey-image,.chain-redraw-figure')];
 function refresh(){panels.forEach(panel=>{
  if(phone()){
   panel.dataset.phoneChart='true';panel.tabIndex=0;
   if(!panel.previousElementSibling?.classList.contains('phone-reading-hint')){
    const hint=document.createElement('p');hint.className='phone-reading-hint diagram-reading-hint';hint.textContent='手機上可捲動查看完整圖表 / Scroll to explore';panel.before(hint);
   }
  }else{delete panel.dataset.phoneChart;panel.removeAttribute('tabindex');if(panel.previousElementSibling?.classList.contains('phone-reading-hint'))panel.previousElementSibling.remove();}
 });}
 const stage=document.querySelector('#stage');
 stage.addEventListener('click',e=>{if(phone()&&!e.target.closest('button,a,video,input,textarea,select'))e.stopPropagation();},true);
 stage.addEventListener('touchstart',e=>{if(phone()&&e.target.closest('[data-phone-chart]'))e.stopPropagation();},{capture:true,passive:true});
 document.addEventListener('keydown',e=>{if(phone()&&e.target.closest('[data-phone-chart]'))e.stopPropagation();},true);
 size.addEventListener('change',refresh);touch.addEventListener('change',refresh);refresh();
})();