import './preview-zoom.css';

export function initPreviewZoom({ viewport, wrapper, frame, select, getPaperHeight }) {
  const width = 793.7;
  let scale = 1;
  function refresh() {
    if (!viewport.clientWidth || !viewport.clientHeight) return;
    const css = getComputedStyle(viewport);
    const availableWidth = viewport.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const availableHeight = viewport.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    const height = getPaperHeight();
    scale = select.value === 'page' ? Math.min(1, availableWidth / width, availableHeight / height) : select.value === 'fit' ? Math.min(1, availableWidth / width) : Number(select.value);
    scale = Math.max(.2, Math.min(3, Number.isFinite(scale) ? scale : 1));
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${scale})`;
    wrapper.style.width = `${width * scale}px`;
    wrapper.style.height = `${height * scale}px`;
  }
  function wheel(event, fromFrame = false) {
    if (!event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    const before = wrapper.getBoundingClientRect();
    const host = frame.getBoundingClientRect();
    const x = fromFrame ? host.left + event.clientX * scale : event.clientX;
    const y = fromFrame ? host.top + event.clientY * scale : event.clientY;
    const point = { x: (x - before.left) / scale, y: (y - before.top) / scale };
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
    const next = Math.max(.2, Math.min(3, scale * Math.exp(-Math.max(-250, Math.min(250, delta)) * .0015)));
    let custom = select.querySelector('[data-custom-zoom]');
    if (!custom) { custom = document.createElement('option'); custom.dataset.customZoom = ''; select.append(custom); }
    custom.value = next.toFixed(4); custom.textContent = `${Math.round(next * 100)}%`; select.value = custom.value;
    refresh();
    const after = wrapper.getBoundingClientRect();
    viewport.scrollLeft += after.left + point.x * scale - x;
    viewport.scrollTop += after.top + point.y * scale - y;
  }
  viewport.closest('.preview-panel').addEventListener('wheel', (event) => wheel(event), { passive: false, capture: true });
  select.addEventListener('change', () => { refresh(); viewport.scrollTop = viewport.scrollLeft = 0; });
  return { refresh, attachDocument(doc) { doc.addEventListener('wheel', (event) => wheel(event, true), { passive: false, capture: true }); } };
}
