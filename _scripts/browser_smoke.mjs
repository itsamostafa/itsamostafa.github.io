// Run the staged site in Chrome, without sending real analytics or booking requests.
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile, readdir, mkdtemp, rm} from 'node:fs/promises';
import {join, extname, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const root=resolve('_site');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.pdf':'application/pdf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4'};
const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  let file=resolve(root,'.'+pathname);
  if(file!==root&&!file.startsWith(root+'/')){res.writeHead(403);res.end();return}
  if(pathname.endsWith('/'))file=join(file,'index.html');
  let body,error=false;
  try{body=await readFile(file)}catch{file=join(root,'404.html');body=await readFile(file);error=true}
  res.writeHead(error?404:200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(body);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=process.env.SITE_BASE||'http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(join(tmpdir(),'portfolio-browser-'));
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try{
 let port;
 for(let i=0;i<100&&!port;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{await sleep(100)}}
 assert(port,'Chrome did not start');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let serial=0, pending=new Map(), problems=[], loaded, pathname='';
 function call(method,params={},sessionId){return new Promise((ok,fail)=>{const id=++serial;pending.set(id,{ok,fail});ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}))})}
 ws.onmessage=async event=>{
  const msg=JSON.parse(event.data);
  if(msg.id){const p=pending.get(msg.id);if(p){pending.delete(msg.id);msg.error?p.fail(Error(msg.error.message)):p.ok(msg.result)}return}
  const p=msg.params||{};
  if(msg.method==='Page.loadEventFired'){loaded?.();return}
  if(msg.method==='Runtime.exceptionThrown')problems.push(p.exceptionDetails.text+' '+(p.exceptionDetails.exception?.description||''));
  if(msg.method==='Log.entryAdded'&&p.entry.source==='security'&&p.entry.level==='error')problems.push(p.entry.text);
  if(msg.method==='Fetch.requestPaused'){
   const url=new URL(p.request.url);
   const isAnalytics=url.hostname==='www.googletagmanager.com';
   if(url.hostname==='videos.pexels.com'){await call('Fetch.failRequest',{requestId:p.requestId,errorReason:'Aborted'});return;}
   try{await call('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:isAnalytics?'application/javascript':'text/html'}],body:Buffer.from(isAnalytics?'':'<!doctype html><title>Booking stub</title>').toString('base64')});}catch(e){if(!String(e).includes('Invalid InterceptionId'))problems.push(String(e));}
  }
 };
 await call('Page.enable');await call('Runtime.enable');await call('Log.enable');
 await call('Fetch.enable',{patterns:[{urlPattern:'https://www.googletagmanager.com/*'},{urlPattern:'https://calendly.com/*'},{urlPattern:'https://videos.pexels.com/*'}]});
 async function evalJS(expression,contextId,sessionId){const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,...(contextId?{contextId}:{})},sessionId);if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value}
 async function navigate(path){pathname=path;const done=new Promise(r=>loaded=r);await call('Page.navigate',{url:base+path});await Promise.race([done,sleep(10000).then(()=>{throw Error('Navigation timeout: '+path)})]);loaded=null;await sleep(80)}
 // Test each page in desktop and mobile with both saved theme preferences.
 const pages=(await readdir(root,{recursive:true})).filter(x=>x.endsWith('.html')).map(x=>'/'+x.replace(/index\.html$/,'')).sort();
 let tested=0;const failures=[];
 for(const width of [1440,390])for(const theme of ['light','dark']){
  await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width===390});
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const init=await call('Page.addScriptToEvaluateOnNewDocument',{source:`try{localStorage.setItem('theme-v2',${JSON.stringify(theme)});Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.__copied=value}}});}catch(e){}`});
  for(const path of pages){
   problems=[];
   try{
    await navigate(path);
    const result=await evalJS(`(async()=>{
      const check=(ok,msg)=>{if(!ok)throw Error(msg)};
      const root=document.documentElement;
      check(root.dataset.theme==='dark','forced dark mode');
      check(root.scrollWidth<=innerWidth+2,'horizontal overflow');
      check(!!document.querySelector('title')&&!!document.querySelector('h1'),'title/h1');
      check(!!document.querySelector('nav[aria-label]'),'navigation');
      check(!document.querySelector('#themeToggle'),'theme toggle disabled');
      const video=document.querySelector('#motionVideo');
      check(video?.paused&&!video.hasAttribute('src'),'reduced-motion video fallback on every page');
      check(document.querySelector('#motionPause').hidden,'motion control hidden when reduced motion is enabled');
      check(getComputedStyle(document.querySelector('.motion-bg')).position==='fixed','fixed cinema backdrop on every page');
      if(location.pathname==='/'){
        check(getComputedStyle(document.querySelector('.availability'),'::before').animationName==='none','reduced motion availability dot');
        check(document.querySelectorAll('.cinema-project-card,.story').length===6,'layered homepage cards');
        check(document.querySelector('h1').textContent.includes('Product Manager'),'updated hero copy');
        const borders=[...document.querySelectorAll('.showcase .art')].map(art=>getComputedStyle(art).borderColor);
        check(borders.length===3&&new Set(borders).size===1,'neutral project borders');
        check([...document.querySelectorAll('.project-grid .project')].every(a=>!a.hidden),'all project cards visible');
        document.querySelector('.scroll-cue').click();
        check(location.hash==='#selected-projects'&&document.activeElement.id==='selected-projects','scroll cue');
      }
      if(${width}===390){const b=document.querySelector('#burger, .nav .burger');if(b){b.click();check(b.getAttribute('aria-expanded')==='true','menu open');document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));check(b.getAttribute('aria-expanded')==='false','menu close')}else check(!!document.querySelector('a.back'),'detail page back navigation')}
      const cp=document.querySelector('[data-copy-url]');if(cp){cp.click();await Promise.resolve();await Promise.resolve();check(window.__copied===cp.dataset.copyUrl,'share copy')}
      const email=document.querySelector('.copy');if(email){email.click();await Promise.resolve();await Promise.resolve();check(window.__copied&&window.__copied.includes('@'),'email copy')}
      const picker=document.querySelector('.picker');if(picker){picker.children[1].click();check(document.querySelectorAll('.project')[1].hidden===false,'project picker')}
      const footer=document.querySelector('.brand-footer');
      if(location.pathname!=='/404.html'){
        check(!!footer,'brand footer');
        const cards=[...footer.querySelectorAll('.footer-card')];
        check(cards.length===4,'four contact cards');
        check(cards.map(a=>a.querySelector('strong').textContent).join('|')==='LinkedIn|GitHub|Email|Book a call','footer labels');
        check(cards[1].querySelector('.footer-card-text > span').textContent==='Explore what I built','updated GitHub description');
        check(cards.every(a=>a.getBoundingClientRect().height>=44),'footer card touch targets');
        if(location.pathname==='/'){
          const glass=getComputedStyle(document.querySelector('.content-flow .section'));
          const footerGlass=getComputedStyle(footer);
          check(footerGlass.backgroundImage===glass.backgroundImage&&footerGlass.backdropFilter===glass.backdropFilter,'footer shares glass card surface');
          check(footerGlass.paddingTop==='10px'&&footerGlass.paddingBottom==='6px','compact footer padding');
        }
        check(footer.querySelector('.footer-feeds a[href="/rss.xml"]')&&footer.querySelector('.footer-feeds a[href="/feed.json"]'),'footer feed discovery');
        const footerMeta=footer.querySelector('.footer-meta'), footerNav=footer.querySelector('.footer-nav'), footerBottom=footer.querySelector('.footer-bottom');
        check(footerMeta?.contains(footerNav)&&footerMeta.contains(footerBottom),'footer navigation and metadata grouped');
        check(getComputedStyle(footerBottom).borderTopWidth==='0px','no footer metadata separator');
        check([...footer.querySelectorAll('.footer-feeds a')].every(a=>a.querySelector('svg')),'feed icons');
        if(location.pathname==='/'&&innerWidth>=1000){
          const navBox=footerNav.getBoundingClientRect(), bottomBox=footerBottom.getBoundingClientRect();
          check(Math.abs(navBox.y+navBox.height/2-bottomBox.y-bottomBox.height/2)<2,'desktop footer metadata shares navigation line');
        }
        check(getComputedStyle(footer.querySelector('.footer-availability'),'::before').animationName==='none','reduced motion footer availability');
        check(getComputedStyle(footer.querySelector('.footer-cards')).gridTemplateColumns.split(' ').length===(innerWidth===390?2:4),'responsive footer card grid');
      }
      for(const book of document.querySelectorAll('[data-book]')){
        book.click();const d=document.querySelector('dialog[open]');
        check(d&&new URL(d.querySelector('iframe').src).hostname==='calendly.com','booking dialog');
        d.close();
        await new Promise(resolve=>d.addEventListener('close',resolve,{once:true}));
        check(document.activeElement===book,'booking focus restored');
      }
      return true;
    })()`);
    assert(result);
    if(path==='/work/spec-check/'){
      assert(await evalJS("document.querySelector('iframe[sandbox]').contentDocument===null"),'opaque sandbox origin');
      const expression=`(()=>{const sections=[...document.querySelectorAll('section')];sections[0].querySelector('[data-to="3"]').click();if(sections[3].hidden||!sections[0].hidden)return false;sections[3].querySelector('button').click();return !sections[0].hidden&&sections.slice(1).every(x=>x.hidden)})()`;
      const tree=await call('Page.getFrameTree');const child=tree.frameTree.childFrames?.find(f=>f.frame.url==='about:srcdoc');
      if(child){
        const world=await call('Page.createIsolatedWorld',{frameId:child.frame.id,worldName:'smoke'});
        assert(await evalJS(expression,world.executionContextId),'prototype pending/status flow');
      }else{
        const targets=await call('Target.getTargets');
        const target=targets.targetInfos.find(t=>t.type==='iframe'&&t.url==='about:srcdoc');
        assert(target,'prototype frame target');
        const attached=await call('Target.attachToTarget',{targetId:target.targetId,flatten:true});
        assert(await evalJS(expression,undefined,attached.sessionId),'prototype pending/status flow');
        await call('Target.detachFromTarget',{sessionId:attached.sessionId});
      }
    }
    assert.deepEqual(problems,[]);tested++;
   }catch(e){failures.push({path,width,theme,error:String(e),problems})}
  }
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier});
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await navigate('/');
 const scrollChecks=await evalJS(`(async()=>{
  const wait=()=>new Promise(r=>setTimeout(r,400));
  const nav=document.querySelector('.nav'),footer=document.querySelector('.site-footer'),card=document.querySelector('.motion-project');
  await wait(); // Allow the initial nav opacity transition to settle.
  const top=getComputedStyle(nav).opacity==='0'&&getComputedStyle(footer).visibility==='hidden';
  window.scrollTo({top:1,behavior:'instant'});await wait();
  const first=getComputedStyle(nav).opacity==='1';
  const initial=card.style.getPropertyValue('--shift');
  window.scrollTo({top:600,behavior:'instant'});await wait();
  const moving=initial!==card.style.getPropertyValue('--shift');
  window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});await wait();
  const r=footer.getBoundingClientRect();
  return {top,first,moving,fixed:getComputedStyle(footer).position==='fixed',bottomAligned:Math.abs(r.bottom-innerHeight)<2,widthAligned:Math.abs(r.left)<2&&Math.abs(r.right-document.documentElement.clientWidth)<2};
 })()`);
 assert(Object.values(scrollChecks).every(Boolean),'scroll-linked cards, first-scroll navigation and fixed footer reveal: '+JSON.stringify(scrollChecks));
 await navigate('/work/');
 const interior=await evalJS(`(async()=>{
  const v=document.querySelector('#motionVideo');
  for(let i=0;i<30&&!v.currentSrc.endsWith('/sunset.mp4');i++)await new Promise(r=>setTimeout(r,100));
  return document.body.classList.contains('sunset-interior')&&v.currentSrc.endsWith('/sunset.mp4')&&getComputedStyle(document.querySelector('.motion-bg')).position==='fixed';
 })()`);
 assert(interior,'interior page uses the fixed sunset video and local fallback');
 // Test an incoming legacy URL from another document, not an in-page hash edit.
 await navigate('/writing/');
 await navigate('/#work');await sleep(250);assert.equal(await evalJS('location.pathname'),'/work/');
 await navigate('/resume');await sleep(250);assert.equal(await evalJS('location.pathname'),'/cv/');
 await navigate('/constructor');assert.equal(await evalJS('location.pathname'),'/constructor');
 console.log(JSON.stringify({tested,total:pages.length*4,failures},null,2));
 if(failures.length)process.exitCode=1;
}finally{ws?.close();chrome.kill();server.close();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{})}


