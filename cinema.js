(() => {
 const d=document, root=d.documentElement, nav=d.getElementById('nav'), hero=d.querySelector('.hero'), video=d.getElementById('motionVideo'), mq=matchMedia('(prefers-reduced-motion: reduce)'), cards=[...d.querySelectorAll('.motion-track')], menu=d.querySelector('.burger'), tabs=d.getElementById('tabs');
 root.classList.add('js');
 const stage=d.querySelector('.footer-stage'), footer=d.querySelector('.site-footer');
 function footerReveal(){
   const height=footer.getBoundingClientRect().height;
   const fixed=!mq.matches&&height<window.innerHeight-(nav.offsetHeight+16);
   stage.classList.toggle('fixed-reveal',fixed);
   stage.style.setProperty('--footer-height',height+'px');
   const reveal=fixed?Math.max(0,Math.min(height,window.innerHeight-stage.getBoundingClientRect().top+0.5)):height;
   stage.style.setProperty('--footer-reveal',reveal+'px');
   stage.classList.toggle('revealing',reveal>0.5);
 }
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(footerReveal).observe(footer);
 footer.addEventListener('focusin',()=>{if(stage.classList.contains('fixed-reveal'))window.scrollTo({top:d.documentElement.scrollHeight,behavior:'instant'})});

 let queued=false, enabled=false, manuallyPaused=false,sourceIndex=0;
 const pause=d.getElementById('motionPause');
 const sources=[...(innerWidth>=1000?[video.dataset.uhd]:[]),video.dataset.hd,'/sunset.mp4'];
 const saveData=()=>Boolean(navigator.connection?.saveData);
 const clamp=x=>Math.max(0,Math.min(1,x));
 function motion(){
  queued=false;const y=window.scrollY,h=window.innerHeight;
  nav.classList.toggle('visible',y>0);footerReveal();
  if(mq.matches){hero.style.removeProperty('--hero-shift');hero.style.removeProperty('--hero-opacity');for(const c of cards) for(const k of ['--shift','--scale','--opacity','--blur','--art-shift'])c.style.removeProperty(k);return}
  const heroP=clamp(y/Math.max(1,hero.offsetHeight));
  hero.style.setProperty('--hero-shift',(-heroP*42)+'px');hero.style.setProperty('--hero-opacity',String(1-heroP*.6));
  for(const c of cards){const r=c.getBoundingClientRect(), isProject=c.classList.contains('motion-project');
   // Geometry of fixed outer track drives transform continuously, including reverse scrolling.
   const delay=isProject&&innerWidth>650?Array.from(c.parentNode.children).indexOf(c)*35:0;const entry=clamp((h-r.top-delay)/(h*.46)), exit=clamp((r.bottom-56)/(h*.23));const p=Math.min(entry,exit);
   const eased=p*p*(3-2*p);
   c.style.setProperty('--shift',((1-eased)*(entry<exit?54:-24))+'px');
   c.style.setProperty('--scale',String(1-(1-eased)*(isProject?.065:.025)));
   c.style.setProperty('--opacity',String(isProject?.63+.37*eased:.87+.13*eased));
   c.style.setProperty('--blur',((1-eased)*(isProject?2.6:0))+'px');
   c.style.setProperty('--art-shift',((1-entry)*19-(1-exit)*12)+'px');
  }
 }
 function queue(){if(!queued){queued=true;requestAnimationFrame(motion)}}
 function updateLabel(){pause.textContent=video.paused?'Play background':'Pause background'}
 function videoState(){
   pause.hidden=mq.matches||saveData()||sourceIndex>=sources.length;
   if(mq.matches||saveData()||manuallyPaused||d.hidden||sourceIndex>=sources.length){video.pause();return}
   if(!enabled){video.src=sources[sourceIndex];enabled=true}video.play().catch(updateLabel)
 }
 video.addEventListener('error',()=>{sourceIndex++;enabled=false;if(sourceIndex>=sources.length){video.removeAttribute('src');video.load()}videoState()});
 video.addEventListener('play',()=>{if(mq.matches||saveData()||manuallyPaused||d.hidden)video.pause();updateLabel()});video.addEventListener('pause',updateLabel);
 pause.addEventListener('click',()=>{manuallyPaused=!video.paused;videoState()});
 navigator.connection?.addEventListener('change',videoState);
 mq.addEventListener('change',()=>{videoState();queue()});d.addEventListener('visibilitychange',()=>{if(d.hidden)video.pause();else videoState()});
 window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue,{passive:true});
 menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!open));tabs.classList.toggle('open',!open)});
 tabs.addEventListener('click',e=>{if(e.target.closest('a')){tabs.classList.remove('open');menu.setAttribute('aria-expanded','false')}});
 d.addEventListener('keydown',e=>{if(e.key==='Escape'){tabs.classList.remove('open');menu.setAttribute('aria-expanded','false')}});
 d.querySelector('.scroll-cue').addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const target=d.querySelector('#selected-projects');
   event.preventDefault();
   target.focus({preventScroll:true});
   target.scrollIntoView({behavior:mq.matches?'instant':'smooth'});
   history.replaceState(null,'','#selected-projects');
 });
 videoState();motion();
})();
