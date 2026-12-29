/* Shared playback only; never modifies page geometry or navigation. */
(() => {
  const video = document.getElementById('motionVideo');
  const pause = document.getElementById('motionPause');
  if (!video || !pause) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const sources = [...(innerWidth >= 1000 ? [video.dataset.uhd] : []), video.dataset.hd, '/sunset.mp4'];
  let source = 0, manuallyPaused = false, failed = false;
  const disabled = () => reduced.matches || Boolean(connection?.saveData) || failed;
  const label = () => { pause.textContent = video.paused ? 'Play background' : 'Pause background'; };
  const update = () => {
    pause.hidden = disabled();
    if (disabled() || manuallyPaused || document.hidden) { video.pause(); label(); return; }
    if (!video.hasAttribute('src')) video.src = sources[source];
    video.play().catch(label);
  };
  video.addEventListener('error', () => {
    if (!video.hasAttribute('src')) return;
    source++;
    video.removeAttribute('src');
    if (source >= sources.length) { failed = true; video.load(); }
    update();
  });
  video.addEventListener('play', () => {
    if (disabled() || manuallyPaused || document.hidden) video.pause();
    label();
  });
  video.addEventListener('pause', label);
  pause.addEventListener('click', () => { manuallyPaused = !video.paused; update(); });
  reduced.addEventListener('change', update);
  connection?.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  update();
})();
