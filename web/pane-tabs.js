import './pane-tabs.css';

export function initPaneTabs() {
  const tabs = [document.querySelector('#controls-tab'), document.querySelector('#source-tab')];
  const panels = [document.querySelector('#controls-panel'), document.querySelector('#source-panel')];
  function activate(index, focus = false) {
    tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1; panels[i].hidden = i !== index; });
    if (focus) tabs[index].focus();
    try { sessionStorage.setItem('lapiscv.pane', String(index)); } catch { /* Switching still works without storage. */ }
    document.querySelector('#compose-view').classList.remove('sources-open');
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }
  let initial = 0;
  try { initial = sessionStorage.getItem('lapiscv.pane') === '1' ? 1 : 0; } catch { /* Default to material selection. */ }
  activate(initial);
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(index));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      activate(event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index, true);
    });
  });
  // Keep the former mobile shortcut functional for older keyboard workflows.
  document.querySelector('#sources-toggle').addEventListener('click', () => activate(0));
  document.querySelector('#close-sources').addEventListener('click', () => activate(1));
}
