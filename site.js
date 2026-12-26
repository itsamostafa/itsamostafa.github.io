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
  }

  if(tabsNav && burger){
    burger.addEventListener('click', function(){
      var open = tabsNav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open);
      burger.textContent = open ? '✕' : '☰';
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

  // ---- Theme toggle ----
  var themeToggle = document.getElementById('themeToggle');
  if(themeToggle){
    themeToggle.addEventListener('click', function(){
      var root = document.documentElement;
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try{ localStorage.setItem('theme-v2', next); }catch(e){}
    });
  }

  // ---- CV preview: fall back to buttons where the browser can't show PDFs inline ----
  if(navigator.pdfViewerEnabled === false){ document.documentElement.classList.add('no-pdf'); }

  var projects = document.querySelectorAll('.project');
  var current = 0;
  document.querySelectorAll('.controls button').forEach(function(button, index){
    button.addEventListener('click', function(){
      projects[current].hidden = true;
      current = (current + (index ? 1 : -1) + projects.length) % projects.length;
      projects[current].hidden = false;
    });
  });
})();
