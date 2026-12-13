(() => {
  document.querySelectorAll('.recovery-panel,.sankey-image,.chain-redraw-figure').forEach(panel => {
    panel.tabIndex = 0; panel.dataset.readingRegion='true';
    panel.setAttribute('role','region');
    panel.setAttribute('aria-label','可捲動閱讀的完整圖表');
    const hint=document.createElement('p');
    hint.className='diagram-reading-hint';
    hint.textContent='圖表可向左右、上下捲動檢視 / Scroll to explore the full diagram';
    panel.before(hint);
  });
})();