import './avatar-cropper.css';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export function cropGeometry(width, height, zoom, center = { x: .5, y: .5 }, size = 280) {
  const scale = Math.max(size / width, size / height) * clamp(zoom, 1, 3);
  return { scale, left: clamp(size / 2 - center.x * width * scale, size - width * scale, 0), top: clamp(size / 2 - center.y * height * scale, size - height * scale, 0) };
}

let dialog;
let current;
function prepareDialog() {
  if (dialog) return;
  dialog = document.createElement('dialog');
  dialog.id = 'avatar-crop-dialog';
  dialog.setAttribute('aria-labelledby', 'avatar-crop-title');
  dialog.innerHTML = `<div class="dialog-header"><h2 id="avatar-crop-title">调整头像区域</h2><button type="button" id="crop-close" aria-label="关闭头像裁剪">×</button></div><p class="crop-hint">拖动照片，将面部移到圆圈内。也可以用方向键微调。</p><div id="crop-viewport" class="crop-viewport" role="img" aria-label="头像裁剪区域，可拖动或使用方向键" tabindex="0"><img id="crop-image" alt="待裁剪照片" draggable="false"><div class="crop-mask"></div></div><label class="crop-zoom-label">缩放<input id="crop-zoom" type="range" min="1" max="3" step="0.01" value="1"><output id="crop-zoom-value">100%</output></label><div class="dialog-actions"><button type="button" id="crop-reset" class="button secondary">重置位置</button><button type="button" id="crop-cancel" class="button secondary">取消</button><button type="button" id="crop-apply" class="button primary">使用此区域</button></div>`;
  document.body.append(dialog);
  const $ = (selector) => dialog.querySelector(selector);
  const viewport = $('#crop-viewport');
  function paint() {
    const { image, geometry } = current;
    const element = $('#crop-image');
    const ratio = (viewport.clientWidth || 280) / 280;
    Object.assign(element.style, { width: `${image.naturalWidth * geometry.scale * ratio}px`, height: `${image.naturalHeight * geometry.scale * ratio}px`, left: `${geometry.left * ratio}px`, top: `${geometry.top * ratio}px` });
    $('#crop-zoom').value = current.zoom;
    $('#crop-zoom-value').textContent = `${Math.round(current.zoom * 100)}%`;
  }
  function finish(value) { const resolve = current?.resolve; current = null; dialog.close(); resolve?.(value); }
  for (const id of ['#crop-cancel', '#crop-close']) $(id).addEventListener('click', () => finish(null));
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(null); });
  $('#crop-reset').addEventListener('click', () => { current.zoom = 1; current.geometry = cropGeometry(current.image.naturalWidth, current.image.naturalHeight, 1); paint(); });
  $('#crop-zoom').addEventListener('input', () => {
    const { image, geometry } = current;
    const center = { x: (140 - geometry.left) / (image.naturalWidth * geometry.scale), y: (140 - geometry.top) / (image.naturalHeight * geometry.scale) };
    current.zoom = Number($('#crop-zoom').value);
    current.geometry = cropGeometry(image.naturalWidth, image.naturalHeight, current.zoom, center);
    paint();
  });
  function pan(dx, dy) {
    if (!current) return;
    const { image, geometry } = current;
    geometry.left = clamp(geometry.left + dx, 280 - image.naturalWidth * geometry.scale, 0);
    geometry.top = clamp(geometry.top + dy, 280 - image.naturalHeight * geometry.scale, 0);
    paint();
  }
  viewport.addEventListener('pointerdown', (event) => {
    if (!current || event.button !== 0) return;
    viewport.setPointerCapture(event.pointerId);
    current.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    viewport.focus();
  });
  viewport.addEventListener('pointermove', (event) => {
    if (current?.pointer?.id !== event.pointerId) return;
    const ratio = 280 / viewport.getBoundingClientRect().width;
    pan((event.clientX - current.pointer.x) * ratio, (event.clientY - current.pointer.y) * ratio);
    current.pointer.x = event.clientX;
    current.pointer.y = event.clientY;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(name, () => { if (current) current.pointer = null; });
  viewport.addEventListener('keydown', (event) => {
    const movements = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!movements[event.key]) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 2;
    pan(...movements[event.key].map((value) => value * step));
  });
  $('#crop-apply').addEventListener('click', () => {
    const { image, geometry, source, zoom } = current;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, 512, 512);
    context.drawImage(image, -geometry.left / geometry.scale, -geometry.top / geometry.scale, 280 / geometry.scale, 280 / geometry.scale, 0, 0, 512, 512);
    try {
      finish({ avatar: canvas.toDataURL('image/jpeg', .92), source, crop: { x: (140 - geometry.left) / (image.naturalWidth * geometry.scale), y: (140 - geometry.top) / (image.naturalHeight * geometry.scale), zoom } });
    } catch { finish(null); }
  });
  dialog.paint = paint;
}

export async function openAvatarCropper(source, crop) {
  prepareDialog();
  if (current) return null;
  const image = new Image();
  if (/^https?:/i.test(source)) image.crossOrigin = 'anonymous';
  image.src = source;
  await image.decode();
  const zoom = clamp(crop?.zoom || 1, 1, 3);
  return new Promise((resolve) => {
    current = { image, source, zoom, resolve, geometry: cropGeometry(image.naturalWidth, image.naturalHeight, zoom, crop || { x: .5, y: .5 }) };
    dialog.querySelector('#crop-image').src = source;
    dialog.paint();
    dialog.showModal();
    dialog.paint();
    dialog.querySelector('#crop-viewport').focus();
  });
}
