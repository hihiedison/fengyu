/* Window spacing is independent of the original presentation styles. */
(() => {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const requested = params.get('view');
  const phonePortrait = matchMedia('(max-width:760px) and (orientation:portrait)');
  const touch = matchMedia('(pointer:coarse)');
  const phonePreview = params.has('phone-preview');
  let pending;

  function apply() {
    pending = undefined;
    const phone = phonePortrait.matches && (touch.matches || phonePreview);
    // Presentation previews and real fullscreen always use the original deck.
    if (document.fullscreenElement || document.webkitFullscreenElement || requested === 'presentation' || phone) {
      delete root.dataset.viewMode;
      return;
    }
    const height = window.visualViewport?.height || window.innerHeight;
    root.dataset.viewMode = requested === 'window' || requested === 'short'
      ? requested
      : height <= 650 ? 'short' : 'window';
  }

  function schedule() {
    if (pending === undefined) pending = requestAnimationFrame(apply);
  }
  apply();
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  document.addEventListener('fullscreenchange', apply);
  document.addEventListener('webkitfullscreenchange', apply);
  phonePortrait.addEventListener('change', apply);
  touch.addEventListener('change', apply);
})();
