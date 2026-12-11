/* 翻頁、轉場與影片播放。投影片文字請在 index.html 修改。 */
(() => {
  'use strict';
  if (new URLSearchParams(location.search).has('layout-audit')) document.body.dataset.layoutAudit = 'true';
  const stage = document.querySelector('#stage');
  const presentation = stage.parentElement;
  const pages = [...stage.querySelectorAll(':scope > article.slide')];
  const caseSequence = stage.querySelector('.case-sequence');
  stage.querySelectorAll('video[data-default-volume]').forEach(video => {
    video.volume = Number(video.dataset.defaultVolume);
  });
  function titleFor(page) {
    const number = page.dataset.page;
    const heading = number === '22' ? caseSequence.querySelector('h1') :
      caseSequence.querySelector(`[data-case-page="${number}"] h2`) || page.querySelector('h1');
    return page.dataset.title ?? heading?.textContent.trim() ?? '';
  }
  function refreshLabels() {
    const page = pages[current];
    const title = titleFor(page);
    page.setAttribute('aria-label', `第 ${current+1} 頁，${title}`);
    document.querySelector('#chapter').textContent = page.dataset.chapter;
    document.querySelector('#short-title').textContent = title;
    document.querySelector('#live').textContent = `第 ${current+1} 頁，共 ${pages.length} 頁。${title}`;
  }
  // Deform the original line art, keeping the top and bottom edges anchored.
  const cover = pages[0];
  const coverLines = cover.querySelector('.cover-line-art');
  const coverMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const waveCanvas = document.createElement('canvas');
  waveCanvas.className = 'cover-line-art cover-wave';
  waveCanvas.setAttribute('aria-hidden', 'true');
  coverLines.after(waveCanvas);
  const waveContext = waveCanvas.getContext('2d');
  let waveFrame = 0;

  function syncCoverWave(active) {
    cancelAnimationFrame(waveFrame);
    if (!active) return;
    cover.classList.remove('cover-wave-running');
    if (coverMotion.matches || !waveContext) return;

    const started = performance.now();
    let lastPaint = -Infinity;
    function paint(now) {
      waveFrame = requestAnimationFrame(paint);
      if (now - started < 1200 || now - lastPaint < 31 || !coverLines.naturalWidth) return;

      lastPaint = now;
      const width = coverLines.naturalWidth;
      const height = coverLines.naturalHeight;
      if (waveCanvas.width !== width || waveCanvas.height !== height) {
        waveCanvas.width = width;
        waveCanvas.height = height;
      }

      const split = Math.round(height * 0.43);
      const step = Math.max(1, Math.round(width / 480));
      const seconds = (now - started - 1200) / 1000;
      const ramp = Math.min(1, seconds / 2.5);
      const amplitude = ramp * ramp * (3 - 2 * ramp) * height;
      waveContext.clearRect(0, 0, width, height);
      for (let x = 0; x < width; x += step) {
        const strip = Math.min(step, width - x);
        const u = (x + strip / 2) / width;
        const lift = amplitude * (
          0.066 * Math.sin(9 * u - 0.28 * seconds) +
          0.043 * Math.sin(16 * u + 0.41 * seconds + 1.3) +
          0.021 * Math.sin(24 * u - 0.17 * seconds)
        );
        const middle = split + lift;
        waveContext.drawImage(coverLines, x, 0, strip, split, x, 0, strip, middle);
        waveContext.drawImage(coverLines, x, split, strip, height - split,
          x, middle, strip, height - middle);
      }
      cover.classList.add('cover-wave-running');
    }
    waveFrame = requestAnimationFrame(paint);
  }

  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.layoutAudit === 'true';
  const preparedMaterialImages = new WeakSet();
  function prepareMaterialImages(page) {
    page?.querySelectorAll('.material-example-photo img').forEach(image => {
      image.loading = 'eager';
      if (!image.decode || preparedMaterialImages.has(image)) return;
      preparedMaterialImages.add(image);
      image.decode().catch(() => preparedMaterialImages.delete(image));
    });
  }
  function playMaterialEntry(page) {
    if (reduce || !page.classList.contains('material-photo-layout')) return;
    const photos = [...page.querySelectorAll('.material-examples .material-example-photo')];
    if (!photos.length || typeof photos[0].animate !== 'function') return;
    const captions = [...page.querySelectorAll('.material-examples figcaption')];
    [...photos, ...captions].forEach(element => element.getAnimations().forEach(animation => {
      if (animation.id === 'material-photo-entry' || animation.id === 'material-caption-entry') animation.cancel();
    }));

    const bounds = page.getBoundingClientRect();
    if (!bounds.width || !page.offsetWidth) return;
    // The shared acceleration is outside the frame. Both photos cross the edge
    // at the same speed, then brake independently as they reach their slots.
    const slidePixels = page.offsetWidth / bounds.width;
    const outside = 48;
    const speed = page.offsetWidth / 1500;
    const accelerationTime = 2 * outside / speed;
    const startTop = photos[0].getBoundingClientRect().top;
    const startTime = document.timeline.currentTime;
    const docks = photos.map(photo => photo.getBoundingClientRect());
    const offset = (x,y) => `translate3d(${x}px, ${y}px, 0)`;

    photos.forEach((photo, index) => {
      const distanceToEdge = (bounds.right - docks[index].left) * slidePixels;
      const brake = Math.min(page.offsetWidth * .077, distanceToEdge * .27);
      const brakingStart = accelerationTime + (distanceToEdge - brake) / speed;
      const duration = brakingStart + 2 * brake / speed;
      const rise = (startTop - docks[index].top) * slidePixels;
      const animation = photo.animate([
        { offset: 0, transform: offset(distanceToEdge + outside, rise), easing:'cubic-bezier(.333333,0,.666667,.333333)' },
        { offset: accelerationTime / duration, transform: offset(distanceToEdge, rise) },
        { offset: brakingStart / duration, transform: offset(brake, rise * brake / distanceToEdge), easing:'cubic-bezier(.333333,.666667,.666667,1)' },
        { offset: 1, transform: offset(0, 0) }
      ], { duration, easing: 'linear' });
      animation.id = 'material-photo-entry';
      if (startTime !== null) animation.startTime = startTime;
      const caption = captions[index].animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: duration, duration: 300, easing: 'ease-out', fill: 'backwards'
      });
      caption.id = 'material-caption-entry';
      if (startTime !== null) caption.startTime = startTime;
    });
  }
  // P4 and P5 share one persistent four-photo strip. Page changes only move
  // this track, so the outgoing and incoming photos cannot drift apart.
  const ribbon=document.createElement('div');ribbon.className='photo-ribbon';ribbon.setAttribute('aria-hidden','true');
  const ribbonTrack=document.createElement('div');ribbonTrack.className='photo-ribbon-track';ribbon.append(ribbonTrack);
  [3,4].forEach(i=>pages[i].querySelectorAll('.photo-panel').forEach(panel=>{
    const copy=panel.cloneNode(true);copy.querySelectorAll('img').forEach(img=>img.loading='eager');ribbonTrack.append(copy);
  }));stage.insertBefore(ribbon,caseSequence);
  const phaseHeadings = [pages[3].querySelector('.heading'), pages[4].querySelector('.heading')];
  const phaseFooters = [pages[3].querySelector('.source'), pages[4].querySelector('.demolition-stages')].filter(Boolean);
  let phaseHeadingHeight = 0, phaseFooterHeight = 0;
  function updatePhaseRows() {
    const headingHeight = Math.max(...phaseHeadings.map(el => el.offsetHeight));
    const footerHeight = Math.max(...phaseFooters.map(el => el?.offsetHeight || 0));
    if (headingHeight === phaseHeadingHeight && footerHeight === phaseFooterHeight) return false;
    phaseHeadingHeight = headingHeight;
    phaseFooterHeight = footerHeight;
    stage.style.setProperty('--phase-heading-height', headingHeight + 'px');
    stage.style.setProperty('--phase-footer-height', footerHeight + 'px');
    return true;
  }
  const ribbonPage=i=>i===3||i===4;
  function syncRibbon(index,previous,resizing=false){
    if(index===5&&previous===4&&!reduce&&!resizing){
      // Continue the same four-photo strip to the left before P6 enters.
      const gap=Number.parseFloat(ribbonTrack.style.getPropertyValue('--ribbon-gap'))||24;
      ribbonTrack.style.transform=`translate3d(${-2*(ribbon.getBoundingClientRect().width+gap)}px,0,0)`;
      return;
    }
    if(!ribbonPage(index)){ribbon.classList.remove('visible');return;}
    updatePhaseRows();
    const pair=pages[index].querySelector('.panel-pair');
    const bounds=pair.getBoundingClientRect(),outer=stage.getBoundingClientRect();
    const gap=Number.parseFloat(getComputedStyle(pair).columnGap)||24;
    const width=bounds.width,card=(width-gap)/2,offset=index===4?-(width+gap):0;
    ribbon.style.left=`${bounds.left-outer.left}px`;ribbon.style.top=`${bounds.top-outer.top}px`;
    ribbon.style.width=`${width}px`;ribbon.style.height=`${bounds.height}px`;
    ribbonTrack.style.setProperty('--ribbon-card',`${card}px`);ribbonTrack.style.setProperty('--ribbon-gap',`${gap}px`);
    if(!ribbonPage(previous)||resizing){
      ribbonTrack.style.transition='none';
      ribbonTrack.style.transform=`translate3d(${offset+(resizing||reduce?0:width+gap)}px,0,0)`;
      ribbon.classList.add('visible');void ribbonTrack.offsetWidth;
      ribbonTrack.style.transition='';
    }else ribbon.classList.add('visible');
    ribbonTrack.style.transform=`translate3d(${offset}px,0,0)`;
  }
  function playCasePhotoEntry(step) {
    const elements = [...caseSequence.querySelectorAll('.case-food-three img,.case-food-three figcaption,.case-water-photos img')];
    elements.forEach(element => element.getAnimations().forEach(animation => {
      if (animation.id.startsWith('case-photo-') || animation.id === 'case-caption-entry') animation.cancel();
    }));
    if (reduce || innerWidth < 761 || (step !== 1 && step !== 2)) return;
    const food = step === 1;
    const detail = caseSequence.querySelector(food ? '.case-food-detail' : '.case-water-detail');
    const cover = caseSequence.querySelector(food ? '.case-cover-food' : '.case-cover-water');
    const photos = [...detail.querySelectorAll(food ? '.case-food-three img' : '.case-water-photos img')];
    const captions = food ? [...detail.querySelectorAll('.case-food-three figcaption')] : [];
    const bounds = caseSequence.getBoundingClientRect();
    const pixels = caseSequence.offsetWidth / bounds.width;
    const big = cover.getBoundingClientRect();
    const docks = photos.map(photo => photo.getBoundingClientRect());
    const outside = 36;
    const speed = caseSequence.offsetWidth / 1500;
    const acceleration = 2 * outside / speed;
    const startTime = document.timeline.currentTime;
    photos.forEach((photo,index) => {
      const dock = docks[index];
      const startLeft = food ? big.right - dock.width : big.left;
      const dx = (startLeft - dock.left) * pixels;
      const distance = Math.abs(dx);
      const sign = food ? -1 : 1;
      const brake = Math.min(caseSequence.offsetWidth * .077, distance * .27);
      const brakingStart = acceleration + Math.max(0,distance - brake) / speed;
      const duration = brakingStart + 2 * brake / speed;
      const animation = photo.animate([
        { offset:0, transform:`translate3d(${dx + sign * outside}px,0,0)`, easing:'cubic-bezier(.333333,0,.666667,.333333)' },
        { offset:acceleration / duration, transform:`translate3d(${dx}px,0,0)` },
        { offset:brakingStart / duration, transform:`translate3d(${sign * brake}px,0,0)`, easing:'cubic-bezier(.333333,.666667,.666667,1)' },
        { offset:1, transform:'translate3d(0,0,0)' }
      ], { duration, easing:'linear' });
      animation.id = food ? 'case-photo-right-entry' : 'case-photo-left-entry';
      if (startTime !== null) animation.startTime = startTime;
      if (captions[index]) {
        const caption = captions[index].animate([{opacity:0},{opacity:1}],{delay:duration,duration:300,easing:'ease-out',fill:'backwards'});
        caption.id = 'case-caption-entry';
        if (startTime !== null) caption.startTime = startTime;
      }
    });
  }
  const caseCovers=[...caseSequence.querySelectorAll('.case-cover')];
  const caseDetails=[...caseSequence.querySelectorAll('.case-detail')];
  function syncCaseSequence(sourcePage){
    const step=sourcePage-22;
    const active=step>=0&&step<=2;
    caseSequence.classList.toggle('visible',active);caseSequence.dataset.step=String(step);
    caseSequence.inert=!active;caseSequence.setAttribute('aria-hidden',String(!active));
    const visible=[active&&step!==2,active&&step!==1,active&&step===2,active&&step===1];
    [...caseCovers,...caseDetails].forEach((el,i)=>{el.inert=!visible[i];el.setAttribute('aria-hidden',String(!visible[i]));});
    playCasePhotoEntry(active ? step : -1);
  }
  const countText = new Map([...stage.querySelectorAll('[data-count]')].map(el => [el, el.textContent.trim()]));
  let current=-1, animationToken=0, swipeTime=0, heroEntryTimer=null, heroExitTimer=null;
  const filmPage = pages.find(p => p.dataset.autoFullscreen === 'true');
  const filmFrame = filmPage?.querySelector('.video-frame');
  const filmVideo = filmPage?.querySelector('video');
  const filmStart = filmPage?.querySelector('.film-start');
  function enterFilmFullscreen() {
    if (document.body.dataset.layoutAudit === 'true' || !filmFrame || document.fullscreenElement === filmFrame) return;
    try {
      const request = filmFrame.requestFullscreen?.() || filmVideo.webkitEnterFullscreen?.();
      request?.catch(() => {}); // The full-viewport player remains usable if fullscreen requires a click.
    } catch (_) {}
  }
  function playFilm() {
    if (!filmVideo || document.body.dataset.layoutAudit === 'true') return;
    enterFilmFullscreen();
    filmVideo.play().then(() => { filmStart.hidden = true; }).catch(() => { filmStart.hidden = false; });
  }
  filmStart?.addEventListener('click', playFilm);
  filmPage?.querySelector('[data-film-fullscreen]')?.addEventListener('click', enterFilmFullscreen);
  filmPage?.querySelector('[data-film-prev]')?.addEventListener('click', () => show(current - 1));
  filmPage?.querySelector('[data-film-next]')?.addEventListener('click', () => show(current + 1));
  function show(index) {
    index=Math.max(0,Math.min(pages.length-1,index));if(index===current)return;
    clearTimeout(heroEntryTimer);heroEntryTimer=null;
    clearTimeout(heroExitTimer);heroExitTimer=null;
    pages[5].classList.remove('hero-exiting');pages[6].classList.remove('from-hero');
    document.body.dataset.heroExit='false';
    const previous=current,token=++animationToken;
    const exitHero=previous===5&&index===6&&!reduce&&pages[5].classList.contains('active');
    if(previous>=0){pages[previous].classList.remove('active');pages[previous].inert=true;pages[previous].setAttribute('aria-hidden','true');pages[previous].querySelectorAll('video').forEach(v=>v.pause());}
    if (previous >= 0 && pages[previous] === filmPage && document.fullscreenElement === filmFrame) {
      document.exitFullscreen().catch(() => {});
    }
    document.body.dataset.film = String(pages[index] === filmPage);
    current=index;
    // Keep the original slide IDs for layout and case content. Navigation uses the current order.
    const page=pages[index];
    const sourcePage=Number(page.dataset.page);
    presentation.dataset.coverGradient = String(
      !page.matches('.kind-cover,.kind-hero,.kind-digital,.kind-chapter,[data-solid-background]')
    );
    document.body.dataset.digital=String(sourcePage===17);document.body.dataset.sankey=String(sourcePage===15);document.body.dataset.flow=String(sourcePage===14);document.body.dataset.chapter=String(sourcePage===18);document.body.dataset.cover=String(index===0);document.body.dataset.hero='false';document.body.dataset.direction=index<previous?'back':'forward';
    if(exitHero){
      pages[5].classList.add('hero-exiting');pages[6].classList.add('from-hero');document.body.dataset.heroExit='true';
      heroExitTimer=setTimeout(()=>{if(token!==animationToken)return;pages[5].classList.remove('hero-exiting');document.body.dataset.heroExit='false';heroExitTimer=null;},1000);
    }
    pages.forEach((p,i)=>{p.classList.toggle('before',i<index);p.classList.toggle('after',i>index)});
    page.inert=false;page.setAttribute('aria-hidden','false');page.scrollTop=0;
    const materialCopy = page.querySelector('.material-copy');
    if (materialCopy) materialCopy.scrollTop = 0;
    [pages[index-1],page,pages[index+1]].forEach(prepareMaterialImages);
    // Restart entry effects; they never consume navigation input.
    page.classList.remove('active');
    const activatePage = () => {
      if(token!==animationToken)return;
      document.body.dataset.hero=String(index===5);
      void page.offsetWidth;
      page.classList.add('active');
      playMaterialEntry(page);
    };
    if(previous===4&&index===5&&!reduce){
      heroEntryTimer=setTimeout(()=>{ribbon.classList.remove('visible');activatePage();heroEntryTimer=null;},1300);
    }else if(exitHero){
      heroEntryTimer=setTimeout(()=>{activatePage();heroEntryTimer=null;},450);
    }else activatePage();
    syncCoverWave(index === 0);
    syncRibbon(index,previous);
    syncCaseSequence(sourcePage);
    document.querySelector('#page-number').textContent=String(index+1).padStart(2,'0');
    refreshLabels();
    document.querySelector('#progress').value=index+1;document.querySelector('#progress').style.setProperty('--fill',`${index/(pages.length-1)*100}%`);
    document.querySelector('#prev').disabled=index===0;document.querySelector('#next').disabled=index===pages.length-1;

    try{history.replaceState(null,'',`#${index+1}`)}catch(_){}
    page.querySelectorAll('img').forEach(im=>im.loading='eager');
    pages[index+1]?.querySelectorAll('img').forEach(im=>im.loading='eager');
    // P4's visible photos live in the persistent ribbon; animate those counters too.
    const counters=[...page.querySelectorAll('[data-count]'),...(index===3?ribbonTrack.querySelectorAll('[data-count]'):[])];
    if(previous===3)ribbonTrack.querySelectorAll('[data-count]').forEach(el=>el.textContent=el.dataset.editedCount ?? countText.get(el));
    counters.forEach(el=>{
      const finalText = el.dataset.editedCount ?? countText.get(el);
      const target = Number(finalText.replace(/,/g, '')), isP4=index===3;
      if (!finalText || !Number.isFinite(target)) return;
      // Let the moving photo reach the viewport before the short 0–9 count begins.
      const start=performance.now()+(isP4?700:0),duration=isP4?2200:1000;
      el.textContent=reduce?finalText:'0';
      const frame=now=>{if(token!==animationToken||el.dataset.editedCount!==undefined)return;const f=reduce?1:Math.max(0,Math.min(1,(now-start)/duration));el.textContent=f===1?finalText:Math.round(target*(1-Math.pow(1-f,isP4?1.5:3)));if(f<1)requestAnimationFrame(frame)};requestAnimationFrame(frame);
    });
    document.dispatchEvent(new Event('deck:pagechange'));
    const video = page.querySelector('video');
    if (video) {
      if (video.loop) video.currentTime = 0;
      if (page === filmPage) playFilm();
      else video.play().catch(() => {});
    }
  }
  const next=()=>show(current+1),prev=()=>show(current-1);
  document.querySelector('#next').addEventListener('click',next);document.querySelector('#prev').addEventListener('click',prev);
  document.querySelector('#progress').addEventListener('input',ev=>show(Number(ev.target.value)-1));
  const help=document.querySelector('#help');const toggleHelp=()=>{help.hidden=!help.hidden};
  document.querySelector('#help-toggle').onclick=toggleHelp;document.querySelector('#help-close').onclick=()=>help.hidden=true;
  async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(_){document.querySelector('#fullscreen').title='可使用瀏覽器的全螢幕功能'}}
  document.querySelector('#fullscreen').onclick=fullscreen;
  document.addEventListener('keydown',ev=>{
    if(ev.target.closest?.('#text-editor,#edit-text,input,textarea,select,video')||ev.ctrlKey||ev.metaKey||ev.altKey)return;
    if(ev.repeat)return;
    if(!help.hidden){if(ev.key==='Escape'||ev.key.toLowerCase()==='h')help.hidden=true;return;}
    if(['ArrowRight','ArrowDown','PageDown',' '].includes(ev.key)){ev.preventDefault();next()}
    else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(ev.key)){ev.preventDefault();prev()}
    else if(ev.key==='Home'){ev.preventDefault();show(0)}else if(ev.key==='End'){ev.preventDefault();show(pages.length-1)}
    else if(ev.key.toLowerCase()==='f'){ev.preventDefault();fullscreen()}else if(ev.key.toLowerCase()==='h')toggleHelp();
  });
  stage.addEventListener('click',ev=>{if(document.querySelector('#text-editor:not([hidden])')||performance.now()-swipeTime<500||ev.target.closest('button,a,video,input')||getSelection()?.toString())return;const r=stage.getBoundingClientRect();if((ev.clientX-r.left)/r.width<.28)prev();else next()});
  let touch=null;stage.addEventListener('touchstart',ev=>{if(document.querySelector('#text-editor:not([hidden])')||ev.target.closest('video,input,button'))return;touch={x:ev.changedTouches[0].clientX,y:ev.changedTouches[0].clientY}},{passive:true});
  stage.addEventListener('touchend',ev=>{if(!touch)return;const dx=ev.changedTouches[0].clientX-touch.x,dy=ev.changedTouches[0].clientY-touch.y;touch=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){swipeTime=performance.now();dx<0?next():prev()}},{passive:true});
  coverMotion.addEventListener('change', () => syncCoverWave(current === 0));
  window.addEventListener('hashchange',()=>{const n=Number(location.hash.slice(1));if(Number.isInteger(n)&&n>=1&&n<=pages.length)show(n-1)});
  window.addEventListener('resize',()=>{if(ribbonPage(current))syncRibbon(current,current,true)});
  const phaseObserver = new ResizeObserver(() => {
    if (ribbonPage(current) && updatePhaseRows()) syncRibbon(current,current,true);
  });
  [...phaseHeadings, ...phaseFooters].forEach(el => phaseObserver.observe(el));
  // Measure the un-stretched rows so titles and routes can have separate shared positions.
  const materialIntros = [...stage.querySelectorAll('.material-photo-layout .material-intro')];
  function alignMaterialRows() {
    const height = Math.max(...materialIntros.map(intro =>
      intro.firstElementChild.offsetHeight + intro.lastElementChild.offsetHeight +
      parseFloat(getComputedStyle(intro).rowGap)
    ));
    if (height > 0) stage.style.setProperty('--material-intro-min', `${height}px`);
  }
  const materialObserver = new ResizeObserver(alignMaterialRows);
  materialIntros.forEach(intro => {
    materialObserver.observe(intro.firstElementChild);
    materialObserver.observe(intro.lastElementChild);
  });
  alignMaterialRows();
  const sankeyArt = stage.querySelector('.sankey-art');
  if (sankeyArt) {
    const { width: drawingWidth, height: drawingHeight } = sankeyArt.viewBox.baseVal;
    const sankeyObserver = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      // The bands span the available width while letters keep their proportions.
      if (width > 0 && height > 0) {
        sankeyArt.style.setProperty('--sankey-label-scale', (height / drawingHeight) / (width / drawingWidth));
      }
    });
    sankeyObserver.observe(sankeyArt);
  }
  const recoveryContent = stage.querySelector('.recovery-content');
  if (recoveryContent) {
    const recoveryPanel = recoveryContent.parentElement;
    const recoveryObserver = new ResizeObserver(() => {
      const scale = Math.min(1,
        recoveryPanel.clientWidth / recoveryContent.offsetWidth,
        recoveryPanel.clientHeight / recoveryContent.offsetHeight);
      recoveryContent.style.setProperty('--recovery-scale', scale);
    });
    recoveryObserver.observe(recoveryPanel);
    recoveryObserver.observe(recoveryContent);
  }
  show(Math.max(0,(Number(location.hash.slice(1))||1)-1));
  window.deck={goTo:n=>show(n-1),next,prev,refreshLabels,get page(){return current+1},get sourcePage(){return Number(pages[current].dataset.page)},get total(){return pages.length}};
})();



