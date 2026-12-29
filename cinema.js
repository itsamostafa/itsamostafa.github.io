(() => {
  const layer = document.querySelector('.motion-bg');
  const video = document.querySelector('#motionVideo');
  const hero = document.querySelector('.bio');
  const button = document.querySelector('#motionPause');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 1000px)');
  let paused = reduced.matches || Boolean(navigator.connection?.saveData);
  let visible = hero.getBoundingClientRect().bottom > 0;
  let frame = 0;

  function label() {
    button.textContent = video.paused ? 'Play background' : 'Pause background';
  }

  function updatePlayback() {
    if (paused || !visible || document.hidden) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) {
      video.src = desktop.matches && !navigator.connection?.saveData
        ? video.dataset.uhd
        : video.dataset.hd;
    }
    video.play().catch(() => label());
  }

  video.playbackRate = 0.82;
  video.addEventListener('play', label);
  video.addEventListener('pause', label);
  video.addEventListener('error', () => {
    if (video.src === video.dataset.uhd) {
      video.src = video.dataset.hd;
      updatePlayback();
    } else {
      button.hidden = true;
    }
  });
  button.hidden = false;
  button.addEventListener('click', () => {
    paused = !video.paused;
    updatePlayback();
  });
  document.addEventListener('visibilitychange', updatePlayback);
  reduced.addEventListener('change', () => {
    paused = reduced.matches || Boolean(navigator.connection?.saveData);
    updatePlayback();
  });

  function sizeBackground() {
    const bottom = hero.getBoundingClientRect().bottom + window.scrollY;
    layer.style.setProperty('--motion-height', Math.ceil(bottom + 125) + 'px');
  }
  new ResizeObserver(sizeBackground).observe(hero);
  window.addEventListener('resize', sizeBackground, {passive: true});
  sizeBackground();

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(layer);

  if (!reduced.matches) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        reveal.unobserve(entry.target);
      }
    }, {threshold: 0.08});
    document.querySelectorAll('.cinema-work-heading, .showcase, .story').forEach(section => {
      if (section.getBoundingClientRect().top <= innerHeight) return;
      section.classList.add('cinema-reveal');
      reveal.observe(section);
    });
  }

  window.addEventListener('scroll', () => {
    if (frame || !visible || reduced.matches) return;
    frame = requestAnimationFrame(() => {
      layer.style.setProperty('--cinema-parallax', Math.min(100, scrollY * 0.13) + 'px');
      frame = 0;
    });
  }, {passive: true});

  document.querySelector('.scroll-cue').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const target = document.querySelector('#selected-projects');
    target.focus({preventScroll: true});
    target.scrollIntoView({behavior: reduced.matches ? 'instant' : 'smooth'});
    history.replaceState(null, '', '#selected-projects');
  });

  updatePlayback();
})();
