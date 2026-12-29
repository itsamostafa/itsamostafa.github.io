(() => {
  const video = document.querySelector('#motionVideo');
  const button = document.querySelector('#motionPause');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 1000px)');
  if (!video || !button) return;
  let manuallyPaused = false, failed = false;
  const saveData = () => Boolean(navigator.connection?.saveData);
  function updateLabel() { button.textContent = video.paused ? 'Play background' : 'Pause background'; }
  function updatePlayback() {
    button.hidden = reduced.matches || saveData() || failed;
    if (reduced.matches || saveData() || manuallyPaused || document.hidden || failed) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) video.src = desktop.matches ? video.dataset.uhd : video.dataset.hd;
    video.play().catch(updateLabel);
  }
  video.playbackRate = .82;
  video.addEventListener('play', updateLabel);
  video.addEventListener('pause', updateLabel);
  video.addEventListener('error', () => {
    if (video.src === video.dataset.uhd) { video.src = video.dataset.hd; updatePlayback(); }
    else { failed = true; video.removeAttribute('src'); video.load(); updatePlayback(); }
  });
  button.addEventListener('click', () => { manuallyPaused = !video.paused; updatePlayback(); });
  document.addEventListener('visibilitychange', updatePlayback);
  reduced.addEventListener('change', updatePlayback);
  navigator.connection?.addEventListener('change', updatePlayback);
  if ('IntersectionObserver' in window && !reduced.matches) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!reduced.matches) entry.target.classList.add('cinema-reveal');
        reveal.unobserve(entry.target);
      }
    }, {threshold: .08});
    document.querySelectorAll('.cinema-card, .story').forEach(section => reveal.observe(section));
  }
  document.querySelector('.scroll-cue')?.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = document.querySelector('#selected-projects');
    if (!target) return;
    event.preventDefault();
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:reduced.matches ? 'instant' : 'smooth'});
    history.replaceState(null,'','#selected-projects');
  });
  updatePlayback();
})();
