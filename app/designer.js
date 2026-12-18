'use strict';

const designer = document.getElementById('designer');
const styleKey = 'sabatina-appearance';
let appearance = Appearance.normalize(null);
try {
  appearance = Appearance.normalize(JSON.parse(localStorage.getItem(styleKey)));
} catch { /* Ignore corrupt preferences. */ }

function setupDesigner() {
  const form = designer.querySelector('form');
  const frame = designer.querySelector('iframe');
  const palette = form.querySelectorAll('[data-bg]');
  const scales = document.getElementById('scales');
  const sizes = { titleSize: 'Título', clockSize: 'Relógio', phaseSize: 'Etapa', countdownSize: 'Cronômetro' };
  for (const [name, label] of Object.entries(sizes)) {
    const row = document.createElement('label');
    row.innerHTML = `${label}<input type="range" name="${name}" min="60" max="140" step="5"><output></output>`;
    scales.appendChild(row);
  }

  function readForm() {
    const draft = {};
    for (const key of Object.keys(Appearance.defaults)) {
      const field = form.elements[key];
      if (field.type === 'checkbox') draft[key] = field.checked;
      else if (field.type === 'range') draft[key] = field.valueAsNumber;
      else draft[key] = field.value;
    }
    return Appearance.normalize(draft);
  }

  function preview() {
    const draft = readForm();
    for (const key of Object.keys(sizes)) {
      form.elements[key].nextElementSibling.value = draft[key] + '%';
    }
    for (const button of palette) button.setAttribute('aria-pressed', button.dataset.bg === draft.background);
    const sample = getActivePhases().length ? getActivePhases() : DEFAULT_PHASES;
    const start = Date.now();
    frame.contentWindow.postMessage({
      type: 'start', appearance: draft, phases: sample, isPaused: true,
      startTimestamp: start, endTimestamp: start + Timer.total(sample) * Timer.MINUTE,
      pausedAt: start + sample[0].minutes * 24000, showPhaseTimer: options.showPhaseTimer
    }, '*');
  }

  function fill(style) {
    for (const [key, value] of Object.entries(style)) {
      const field = form.elements[key];
      if (field.type === 'checkbox') field.checked = value;
      else field.value = value;
    }
    preview();
  }

  palette.forEach(button => {
    button.style.background = button.dataset.bg;
    if (button.dataset.bg === '#faf5e9') button.style.color = '#111827';
    button.onclick = () => {
      form.elements.background.value = button.dataset.bg;
      preview();
    };
  });
  frame.addEventListener('load', () => { if (designer.open) preview(); });
  document.getElementById('customize').onclick = () => {
    designer.showModal();
    designer.querySelector('.settings').scrollTop = 0;
    fill(appearance);
  };
  form.oninput = preview;
  document.getElementById('restore-style').onclick = () => fill(Appearance.defaults);
  form.onsubmit = event => {
    if (event.submitter?.value !== 'apply') return;
    appearance = readForm();
    localStorage.setItem(styleKey, JSON.stringify(appearance));
    sendCommand({ type: 'style' });
    showFeedback('Apresentação atualizada');
  };
  sendCommand({ type: 'style' });
}
setupDesigner();
