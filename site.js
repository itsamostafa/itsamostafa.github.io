/* Shared navigation, theme and project gallery. */
(function(){

  // ---- Mark the tab for the page we're on ----
  var path = location.pathname.replace(/index\.html$/, '');
  if(path.length > 1 && path.slice(-1) !== '/') path += '/';
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab[data-path]'));
  var best = null;
  tabs.forEach(function(a){
    var p = a.dataset.path;
    if(path === p || (p !== '/' && path.indexOf(p) === 0)){
      if(!best || p.length > best.dataset.path.length) best = a;
    }
  });
  tabs.forEach(function(a){ a.classList.toggle('active', a === best); });
  if(best) best.setAttribute('aria-current', 'page');

  // ---- Legacy /#work style anchors now have real pages ----
  var LEGACY = { '#about': '/', '#work': '/work/', '#writing': '/writing/', '#experience': '/experience/', '#contact': '/contact/' };
  if(path === '/' && LEGACY[location.hash] && LEGACY[location.hash] !== '/'){
    location.replace(LEGACY[location.hash]);
    return;
  }

  // ---- Mobile menu ----
  var tabsNav = document.getElementById('tabs');
  var burger  = document.getElementById('burger');

  function closeMenu(){
    tabsNav.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
    burger.textContent = '☰';
    burger.setAttribute('aria-label','Open menu');
  }

  if(tabsNav && burger){
    closeMenu();
    burger.closest('header').addEventListener('focusout', function(event){
      if (event.relatedTarget && !this.contains(event.relatedTarget)) closeMenu();
    });
    matchMedia('(max-width:880px)').addEventListener('change', closeMenu);
    burger.addEventListener('click', function(event){
      var open = tabsNav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open);
      burger.textContent = open ? '✕' : '☰';
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (open && !event.detail) tabs[0].focus();
    });
    tabs.forEach(function(a){ a.addEventListener('click', closeMenu); });
    document.addEventListener('click', function(e){
      if(!tabsNav.classList.contains('open')) return;
      if(e.target === burger || burger.contains(e.target)) return;
      if(tabsNav.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener('keydown', function(e){
      if(e.key === 'Escape' && tabsNav.classList.contains('open')){
        closeMenu();
        burger.focus();
      }
    });
  }

  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  /* Temporarily disable switching to light mode.
  const toggle = document.querySelector('#themeToggle');
  let transition;
  let dark = root.dataset.theme === 'dark';
  function labelTheme(){
    toggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
  labelTheme();
  toggle.addEventListener('click', () => {
    dark = !dark;
    function apply(){
      root.dataset.theme = dark ? 'dark' : 'light';
      labelTheme();
      try { localStorage.setItem('theme-v2', root.dataset.theme); } catch {}
    }
    transition?.skipTransition();
    if (reduced.matches || !document.startViewTransition) return apply();
    const box = toggle.getBoundingClientRect();
    root.style.setProperty('--origin', (box.left + box.width/2)+'px '+(box.top + box.height/2)+'px');
    transition = document.startViewTransition(apply);
  });
  */

  if(navigator.pdfViewerEnabled === false) root.classList.add('no-pdf');

  const copy = document.querySelector('.copy');
  if (copy && navigator.clipboard?.writeText) {
    copy.hidden = false;
    const label = copy.querySelector('span');
    const email = document.querySelector('.contact-links a[href^="mailto:"]').href.slice(7);
    let request = 0, timer;
    copy.onclick = async () => {
      const id = ++request;
      clearTimeout(timer);
      copy.classList.remove('copied');
      label.textContent = 'Copying…';
      try {
        await navigator.clipboard.writeText(email);
        if (id !== request) return;
        copy.classList.add('copied');
        label.textContent = 'Copied';
        timer = setTimeout(() => {
          copy.classList.remove('copied');
          label.textContent = 'Copy email';
        }, 2200);
      } catch {
        if (id === request) label.textContent = 'Copy failed. Select the address above.';
      }
    };
  }

  document.querySelectorAll('[data-copy-url]').forEach(button => {
    const label = button.querySelector('span');
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(button.dataset.copyUrl);
        label.textContent = 'Copied';
      } catch {
        label.textContent = 'Copy failed';
      }
      timer = setTimeout(() => label.textContent = 'Copy link', 1600);
    });
  });

  const projects = [...document.querySelectorAll('.project')];
  if (!projects.length) return;
  const picker = document.querySelector('.picker');
  if (!picker) return;
  const options = [...picker.children];
  picker.hidden = false;
  let current = 0;
  function select(index){
    current = (index + projects.length) % projects.length;
    projects.forEach((project, i) => {
      const active = current === i;
      project.hidden = !active;
      options[i].setAttribute('aria-current', String(active));
      options[i].setAttribute('aria-label', options[i].textContent + ', project '+(i+1)+' of '+projects.length);
      if (active) project.setAttribute('aria-current','true');
      else project.removeAttribute('aria-current');
    });
  }
  const showcase = picker.closest('.showcase');
  const announcements = showcase.querySelector('[aria-live]');
  let playing = !reduced.matches;
  let timer;
  let hovering = showcase.matches(':hover');

  function schedule(){
    clearTimeout(timer);
    const running = playing && !hovering && !showcase.contains(document.activeElement) && !document.hidden;
    announcements.setAttribute('aria-live', running ? 'off' : 'polite');
    if (running) {
      timer = setTimeout(() => {
        select(current + 1);
        schedule();
      }, 6000);
    }
  }

  function choose(index){
    playing = false;
    schedule();
    select(index);
  }

  showcase.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hovering = true;
    schedule();
  });
  showcase.addEventListener('pointerleave', () => {
    hovering = false;
    schedule();
  });
  showcase.addEventListener('focusin', schedule);
  showcase.addEventListener('focusout', () => setTimeout(schedule, 0));
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => {
    if (reduced.matches) playing = false;
    schedule();
  });
  options.forEach((button, i) => button.onclick = () => choose(i));
  showcase.querySelectorAll('.controls button').forEach((button, i) => {
    button.onclick = () => choose(current + (i ? 1 : -1));
  });
  select(0);
  schedule();
})();

(() => {
  if (!window.HTMLDialogElement) return;
  document.querySelectorAll('[data-book]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const dialog = document.createElement('dialog');
      dialog.className = 'booking';
      dialog.setAttribute('aria-label', 'Intro Call');
      dialog.innerHTML = `<form method="dialog"><strong>Intro Call · 30 min</strong>
        <button aria-label="Close booking">×</button></form>
        <iframe title="Choose a time with Ahmed Mostafa" referrerpolicy="strict-origin-when-cross-origin" allow="camera 'none'; microphone 'none'; geolocation 'none'"></iframe>`;
      const url = new URL(link.href);
      const theme = getComputedStyle(document.documentElement);
      const color = name => theme.getPropertyValue(name).trim().replace(/^#/, '');
      url.search = new URLSearchParams({
        embed_domain: location.hostname, embed_type: 'Inline',
        hide_event_type_details: '1',
        ...(document.documentElement.dataset.theme === 'dark'
          ? { background_color: color('--surface'), text_color: color('--ink'), primary_color: color('--accent-text') }
          : { primary_color: '244dda' })
      });
      dialog.querySelector('iframe').src = url.href;
      dialog.addEventListener('click', e => {
        if (e.target === dialog) dialog.close();
      });
      dialog.addEventListener('close', () => {
        dialog.remove();
        link.focus({preventScroll: true});
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  });
})();

// Preserve a readable copyright year even when JavaScript is unavailable.
document.querySelectorAll('[data-copyright-year]').forEach(node => {
  node.textContent = new Date().getFullYear();
});

