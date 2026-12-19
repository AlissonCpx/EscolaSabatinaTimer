'use strict';

const CX = 200, CY = 200, R = 170;
const STORAGE_KEY_MONITOR = 'sabatina-selected-monitor';
const STORAGE_KEY_PHASES = 'sabatina-phases';
const STORAGE_KEY_ENDTIME = 'sabatina-end-time';

const PHASE_COLORS = ['#F5C842','#4A90D9','#6BAE75','#E88080','#B07CD8','#D4A05A','#5BC0BE','#C76F7E'];

const DEFAULT_PHASES = [
  { name: 'Confraternização', minutes: 10, color: '#F5C842', enabled: true },
  { name: 'Estudo da Lição',  minutes: 30, color: '#4A90D9', enabled: true },
  { name: 'Pastoreiro',       minutes: 15, color: '#6BAE75', enabled: true }
];

let phases = loadPhases();
let startTimestamp = null, endTimestamp = null;
let isRunning = false, isPaused = false, pausedAt = null;
let currentPhaseIndex = -1, previewAnimId = null;
let displayOpen = false, selectedDisplayId = null;

let transition = null;
const storedEnd = Number(localStorage.getItem('sabatina-manual-end'));
let manualEnd = storedEnd > Date.now() && new Date(storedEnd).toDateString() === new Date().toDateString()
  ? storedEnd : null;

const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const endTimeInput = document.getElementById('end-time-input');
const statusText = document.getElementById('status-text');
const timeRemaining = document.getElementById('time-remaining');
const previewArcs = document.getElementById('preview-arcs');
const previewHand = document.getElementById('preview-hand');
const previewPhaseLabel = document.getElementById('preview-phase-label');
const feedbackEl = document.getElementById('feedback');
const adjustButtons = document.querySelectorAll('.btn-adjust');
const monitorSelect = document.getElementById('monitor-select');
const timeLabel = document.getElementById('time-label');
const btnOpenDisplay = document.getElementById('btn-open-display');
const btnCloseDisplay = document.getElementById('btn-close-display');
const phasesList = document.getElementById('phases-list');
const btnAddPhase = document.getElementById('btn-add-phase');
const chkPhaseTimer = document.getElementById('chk-phase-timer');
const chkSound = document.getElementById('chk-sound');

// Options state (persisted)
const STORAGE_KEY_OPTIONS = 'sabatina-options';
let options = loadOptions();
function loadOptions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OPTIONS);
    if (raw) {
      const saved = JSON.parse(raw);
      return { showPhaseTimer: saved?.showPhaseTimer !== false, playSoundOnEnd: saved?.playSoundOnEnd === true };
    }
  } catch(e) {}
  return { showPhaseTimer: true, playSoundOnEnd: false };
}
function saveOptions() { localStorage.setItem(STORAGE_KEY_OPTIONS, JSON.stringify(options)); }

// Apply saved options to checkboxes
chkPhaseTimer.classList.toggle('checked', options.showPhaseTimer);
chkPhaseTimer.setAttribute('aria-checked', options.showPhaseTimer);
chkSound.classList.toggle('checked', options.playSoundOnEnd);
chkSound.setAttribute('aria-checked', options.playSoundOnEnd);

function publish(reason) {
  sendCommand({ type: 'start', reason, phases, startTimestamp, endTimestamp, transition,
    isPaused, pausedAt, ...options });
}

chkPhaseTimer.addEventListener('click', () => {
  options.showPhaseTimer = !options.showPhaseTimer;
  chkPhaseTimer.classList.toggle('checked', options.showPhaseTimer);
  chkPhaseTimer.setAttribute('aria-checked', options.showPhaseTimer);
  saveOptions(); if (isRunning) publish('options');
});
chkSound.addEventListener('click', () => {
  options.playSoundOnEnd = !options.playSoundOnEnd;
  chkSound.classList.toggle('checked', options.playSoundOnEnd);
  chkSound.setAttribute('aria-checked', options.playSoundOnEnd);
  saveOptions(); if (isRunning) publish('options');
});

// === Phases persistence ===
function loadPhases() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PHASES);
    if (raw) {
      const loaded = JSON.parse(raw);
      if (Array.isArray(loaded) && loaded.length) {
        return loaded.map(p => {
          const minutes = p.minutes ?? p.weight;
          if (typeof p.name !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.color) ||
              !Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440) {
            throw new Error('Etapa inválida');
          }
          return { name: p.name, minutes, color: p.color, enabled: p.enabled !== false };
        });
      }
    }
  } catch(e) {}
  return DEFAULT_PHASES.map(p => ({...p}));
}
function savePhases() { localStorage.setItem(STORAGE_KEY_PHASES, JSON.stringify(phases)); }
function getActivePhases() { return phases.filter(p => p.enabled); }
function getTotalMinutes() { return Timer.total(getActivePhases()); }
function timerNow() { return pausedAt ?? Date.now(); }
function elapsed() { return isRunning ? Math.max(0, timerNow() - startTimestamp) : 0; }

// A running phase may be renamed or extended, but moving it would
// retroactively change the program. Only future phases can be reordered.
function lockPhases() {
  const active = getActivePhases();
  const current = isRunning ? phases.indexOf(active[currentPhaseIndex]) : -1;
  document.getElementById('btn-reset-phases').disabled = isRunning;
  Array.from(phasesList.children).forEach((row, i) => {
    row.classList.toggle('current', i === current);
    row.querySelectorAll('button,input').forEach(el => {
      const structural = el.matches('.phase-toggle,.phase-remove-btn,.phase-order-btn');
      el.disabled = i < current || (i === current && structural) ||
        (el.matches('.phase-order-btn') && i + Number(el.dataset.dir) <= current);
    });
  });
}

function changeMinutes(i, minutes) {
  const phase = phases[i];
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440) {
    showFeedback('Use de 1 a 1440 minutos inteiros');
  } else if (isRunning && phase === getActivePhases()[currentPhaseIndex] &&
      (Timer.total(getActivePhases().slice(0, currentPhaseIndex)) + minutes) * Timer.MINUTE <= elapsed()) {
    showFeedback('A etapa não pode terminar no passado');
  } else {
    phase.minutes = minutes;
    savePhases();
    syncEndTimeFromPhases();
  }
  renderPhases();
}

// === Render phases ===
function renderPhases() {
  phasesList.innerHTML = '';
  phases.forEach((phase, i) => {
    const row = document.createElement('div');
    row.className = 'phase-row' + (phase.enabled ? '' : ' disabled');
    row.innerHTML = `
      <input type="color" class="phase-color-dot" value="${phase.color}" aria-label="Cor da etapa" title="Cor da etapa">
      <button class="phase-toggle ${phase.enabled ? 'checked' : ''}" data-i="${i}" title="Ativar/desativar esta etapa">${phase.enabled ? '✓' : ''}</button>
      <input class="phase-name-input"  data-i="${i}" title="Nome da etapa" />
      <div class="phase-weight-group">
        <button class="phase-weight-btn" data-i="${i}" data-dir="-1" title="Diminuir minutos">−</button>
        <input class="phase-minutes-input" value="${phase.minutes}" data-i="${i}" title="Minutos desta etapa (clique para editar)" />
        <span class="unit">min</span>
        <button class="phase-weight-btn" data-i="${i}" data-dir="1" title="Aumentar minutos">+</button>
      </div>

      <div class="phase-order-btns">
        <button class="phase-order-btn" data-i="${i}" data-dir="-1" title="Mover para cima">↑</button>
        <button class="phase-order-btn" data-i="${i}" data-dir="1" title="Mover para baixo">↓</button>
      </div>
      <button class="phase-remove-btn" data-i="${i}" title="Remover esta etapa">×</button>
    `;
    row.querySelector('.phase-name-input').value = phase.name;
    phasesList.appendChild(row);
  });

  document.getElementById('total').textContent = getTotalMinutes() + ' min';
  if (!isRunning) showPlan();
  lockPhases();
  phasesList.querySelectorAll('.phase-color-dot').forEach((input, i) => {
    input.onchange = () => {
      phases[i].color = input.value;
      savePhases();
      if (isRunning) sendPhasesUpdate(); else drawPreviewArcs();
    };
  });
  // Bind events
  phasesList.querySelectorAll('.phase-toggle').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.i; phases[i].enabled = !phases[i].enabled;
    savePhases(); renderPhases(); syncEndTimeFromPhases();
  }));
  phasesList.querySelectorAll('.phase-name-input').forEach(inp => inp.addEventListener('change', () => {
    const i = +inp.dataset.i; phases[i].name = inp.value;
    savePhases(); if (isRunning) sendPhasesUpdate();
  }));
  phasesList.querySelectorAll('.phase-weight-btn').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.i, dir = +b.dataset.dir;
    changeMinutes(i, phases[i].minutes + dir);
  }));
  phasesList.querySelectorAll('.phase-minutes-input').forEach(inp => inp.addEventListener('change', () => {
    changeMinutes(+inp.dataset.i, /^\d+$/.test(inp.value.trim()) ? Number(inp.value) : NaN);
  }));
  phasesList.querySelectorAll('.phase-order-btn').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.i, dir = +b.dataset.dir;
    const ni = i + dir;
    if (ni < 0 || ni >= phases.length) return;
    [phases[i], phases[ni]] = [phases[ni], phases[i]];
    savePhases(); renderPhases(); if (isRunning) sendPhasesUpdate();
  }));
  phasesList.querySelectorAll('.phase-remove-btn').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.i;
    phases.splice(i, 1);
    savePhases(); renderPhases(); syncEndTimeFromPhases();
  }));
}

// Sync end time from phase minutes — also updates running timer
function syncEndTimeFromPhases() {
  localStorage.removeItem('sabatina-manual-end');
  manualEnd = null;
  const remainder = isRunning ? (endTimestamp - startTimestamp) % Timer.MINUTE : 0;
  const end = (isRunning ? startTimestamp : Date.now()) + getTotalMinutes() * Timer.MINUTE + remainder;
  if (isRunning) applyEnd(end);
  else updateEndTimeInput(end);
}

btnAddPhase.addEventListener('click', () => {
  setEditing(false);
  const colorIdx = phases.length % PHASE_COLORS.length;
  phases.push({ name: 'Nova Etapa', minutes: 10, color: PHASE_COLORS[colorIdx], enabled: true });
  savePhases(); renderPhases(); syncEndTimeFromPhases();
  phasesList.lastElementChild.querySelector('.phase-name-input').select();
});

document.getElementById('btn-reset-phases').addEventListener('click', () => {
  phases = DEFAULT_PHASES.map(p => ({...p}));
  savePhases(); renderPhases(); syncEndTimeFromPhases();
  showFeedback('Etapas e horário restaurados');
});

function sendPhasesUpdate() {
  publish('phases');
  currentPhaseIndex = -1;
  drawPreviewArcs(); updatePreview();
}

// === Monitor ===
async function loadDisplays() {
  const displays = await window.electronAPI.getDisplays();
  monitorSelect.innerHTML = '';
  displays.forEach((d, i) => {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = d.isPrimary ? 'Tela principal' : 'Monitor ' + (i+1) + ' · ' + d.label;
    opt.title = d.label + ' · ' + d.resolution;
    monitorSelect.appendChild(opt);
  });

  const saved = localStorage.getItem(STORAGE_KEY_MONITOR);
  if (saved && displays.find(d => d.id === +saved)) monitorSelect.value = saved;
  else { const np = displays.find(d => !d.isPrimary); if (np) monitorSelect.value = np.id; }
  selectedDisplayId = +monitorSelect.value;
  window.dispatchEvent(new Event('projectionchange'));
}
monitorSelect.addEventListener('change', () => {
  selectedDisplayId = +monitorSelect.value;
  window.dispatchEvent(new Event('projectionchange'));
  localStorage.setItem(STORAGE_KEY_MONITOR, String(selectedDisplayId));
});

function updateDisplayButtons() {
  monitorSelect.disabled = displayOpen;
  btnOpenDisplay.hidden = displayOpen;
  btnCloseDisplay.hidden = !displayOpen;
  window.dispatchEvent(new Event('projectionchange'));
}
btnOpenDisplay.addEventListener('click', async () => {
  if (!displayOpen) {
    selectedDisplayId = +monitorSelect.value;
    localStorage.setItem(STORAGE_KEY_MONITOR, String(selectedDisplayId));
    await window.electronAPI.openDisplay(selectedDisplayId);
    displayOpen = true; updateDisplayButtons(); showFeedback('Projeção aberta');
  }
});
btnCloseDisplay.addEventListener('click', async () => {
  if (displayOpen) {
    await window.electronAPI.closeDisplay();
    displayOpen = false; updateDisplayButtons(); showFeedback('Projeção fechada');
  }
});
window.electronAPI.onDisplayClosed(() => { displayOpen = false; updateDisplayButtons(); });

function sendCommand(cmd) { window.electronAPI.sendTimerCommand({ ...cmd, appearance }); }
let feedbackTimeout;
function showFeedback(msg) {
  clearTimeout(feedbackTimeout);
  feedbackEl.textContent = msg; feedbackEl.classList.add('show');
  feedbackTimeout = setTimeout(() => feedbackEl.classList.remove('show'), 1500);
}

// === SVG ===
function polarToCartesian(cx, cy, r, a) {
  const rad = a * Math.PI / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}
function describeArc(cx, cy, r, s, e) {
  if (e - s >= 359.9) e = s + 359.9;
  const st = polarToCartesian(cx, cy, r, e), en = polarToCartesian(cx, cy, r, s);
  return `M ${st.x} ${st.y} A ${r} ${r} 0 ${(e-s)>180?1:0} 0 ${en.x} ${en.y}`;
}
function drawPreviewArcs() {
  previewArcs.innerHTML = '';
  const duration = isRunning ? endTimestamp - startTimestamp : getTotalMinutes() * Timer.MINUTE;
  const active = getActivePhases();
  let off = 0;
  active.forEach((p, i) => {
    const a = Timer.arcAngle(p, i === active.length - 1, duration, off);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const gap = active.length > 1 ? Math.min(2, a / 4) : 0;
    path.setAttribute('d', describeArc(CX, CY, R, off + gap, off + a - gap));
    path.setAttribute('stroke', p.color);
    path.classList.add('preview-arc');
    if (i === currentPhaseIndex) path.classList.add('active');
    else if (i < currentPhaseIndex) path.classList.add('completed');
    previewArcs.appendChild(path);
    off += a;
  });
}

// === Time ===
function getEndTimestampFromInput() {
  if (!endTimeInput.value) return NaN;
  const [h, m] = endTimeInput.value.split(':').map(Number);
  const d = new Date(Date.now());
  d.setHours(h, m, 0, 0);
  // During a pause the schedule is expressed relative to the frozen clock.
  return d.getTime() - (isPaused ? Date.now() - pausedAt : 0);
}
function updateEndTimeInput(ts) {
  const d = new Date(ts);
  const val = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  endTimeInput.value = val;
  if (localStorage.getItem(STORAGE_KEY_ENDTIME) !== val) localStorage.setItem(STORAGE_KEY_ENDTIME, val);
}
function updatePreview() {
  if (!isRunning) return;
  const now = timerNow();
  const duration = endTimestamp - startTimestamp;
  const passed = Math.max(0, now - startTimestamp);
  const visual = Timer.visualEnd(endTimestamp, transition, now) - startTimestamp;
  const prog = Math.min(passed / visual, 1);
  previewHand.setAttribute('transform', `rotate(${prog*360} ${CX} ${CY})`);
  const active = getActivePhases();
  const { index } = Timer.position(active, passed, duration);
  if (index !== currentPhaseIndex) {
    currentPhaseIndex = index;
    drawPreviewArcs();
    lockPhases();
    if (index >= 0) {
      previewPhaseLabel.textContent = active[index].name;
      previewPhaseLabel.style.color = active[index].color;
    }
  }
  showTime(duration - passed);
  if (passed >= duration) concludeSession();
}
function previewTick() {
  if (!isRunning || isPaused) return;
  updatePreview(); previewAnimId = requestAnimationFrame(previewTick);
}

// === Actions ===
function startSession() {
  if (isRunning) return;
  const active = getActivePhases();
  if (!active.length) return showFeedback('Ative pelo menos 1 etapa!');
  const now = Date.now();
  if (manualEnd !== null && !Timer.redistribute(active, manualEnd - now)) {
    return showFeedback('Escolha um horário futuro com pelo menos 1 min por etapa');
  }
  startTimestamp = now;
  endTimestamp = manualEnd ?? now + Timer.total(active) * Timer.MINUTE;
  localStorage.removeItem('sabatina-manual-end');
  manualEnd = transition = pausedAt = null;
  isRunning = true; isPaused = false; currentPhaseIndex = -1;
  renderPhases();
  updateEndTimeInput(endTimestamp);
  publish('start');
  btnStart.disabled = true;
  btnPause.disabled = false;
  pauseButton(false);
  timeLabel.textContent = 'Tempo restante';
  adjustButtons.forEach(b => b.disabled = false);
  statusText.textContent = 'Em andamento'; statusText.className = 'running';
  previewTick();
}

function togglePause() {
  if (!isRunning) return;
  if (isPaused) {
    const delay = Date.now() - pausedAt;
    startTimestamp += delay;
    endTimestamp += delay;
    transition = pausedAt = null; isPaused = false;
    updateEndTimeInput(endTimestamp);
    pauseButton(false); statusText.textContent = 'Em andamento'; statusText.className = 'running';
    publish('resume'); previewTick();
  } else {
    pausedAt = Date.now();
    updatePreview();
    if (!isRunning) { pausedAt = null; return; }
    isPaused = true;
    pauseButton(true); statusText.textContent = 'Pausado'; statusText.className = 'paused';
    publish('pause');
    cancelAnimationFrame(previewAnimId);
  }
}

function applyEnd(end) {
  const now = timerNow();
  transition = { start: now, from: Timer.visualEnd(endTimestamp, transition, now) };
  endTimestamp = end;
  updateEndTimeInput(end + (isPaused ? Date.now() - pausedAt : 0));
  publish('adjust');
  drawPreviewArcs();
  updatePreview();
}

function adjustEndTime(dm) {
  if (!isRunning) return;
  const end = endTimestamp + dm * Timer.MINUTE;
  if (!Timer.redistribute(getActivePhases(), end - startTimestamp, elapsed())) {
    return showFeedback('Tempo insuficiente para as etapas restantes');
  }
  renderPhases();
  applyEnd(end);
}

function resetSession() {
  isRunning = false; isPaused = false;
  startTimestamp = null; endTimestamp = null; pausedAt = null; currentPhaseIndex = -1;
  localStorage.removeItem('sabatina-manual-end');
  transition = manualEnd = null;
  lockPhases();
  if (previewAnimId) cancelAnimationFrame(previewAnimId);
  sendCommand({ type: 'reset' });
  previewArcs.innerHTML = '';
  previewHand.setAttribute('transform', `rotate(0 ${CX} ${CY})`);
  previewPhaseLabel.textContent = '';
  btnStart.disabled = false;
  btnPause.disabled = true; pauseButton(false);
  adjustButtons.forEach(b => b.disabled = true);
  statusText.textContent = 'Aguardando início'; statusText.className = '';
  showPlan(); updateEndTimeInput(Date.now() + getTotalMinutes() * Timer.MINUTE);
}
function concludeSession() {
  window.electronAPI.timerEnded();
  isRunning = false; if (previewAnimId) cancelAnimationFrame(previewAnimId);
  statusText.textContent = 'Concluído'; statusText.className = 'concluded';
  timeRemaining.textContent = '00:00';
  previewPhaseLabel.textContent = 'Concluído'; previewPhaseLabel.style.color = '#F5C842';
  btnPause.disabled = true;
  btnStart.disabled = false;
  adjustButtons.forEach(b => b.disabled = true);
  startTimestamp = endTimestamp = transition = null;
  lockPhases();
}

// === Events ===
btnStart.addEventListener('click', startSession);
btnPause.addEventListener('click', togglePause);
btnReset.addEventListener('click', resetSession);
adjustButtons.forEach(b => b.addEventListener('click', () => adjustEndTime(+b.dataset.delta)));

endTimeInput.addEventListener('change', () => {
  const end = getEndTimestampFromInput();
  const base = isRunning ? startTimestamp : Date.now();
  if (end <= timerNow() || !Timer.redistribute(getActivePhases(), end - base, elapsed())) {
    showFeedback('Horário inválido ou tempo insuficiente');
    updateEndTimeInput(endTimestamp ?? manualEnd ?? base + getTotalMinutes() * Timer.MINUTE);
    return;
  }
  renderPhases();
  if (isRunning) applyEnd(end);
  else {
    manualEnd = end;
    localStorage.setItem('sabatina-manual-end', String(end));
    savePhases();
    updateEndTimeInput(end);
  }
  showFeedback('Horário atualizado');
});

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'Escape' && displayOpen) { window.electronAPI.closeDisplay(); return; }
  if (e.target.matches?.('button:focus-visible') && e.code === 'Space' && ![btnStart, btnPause].includes(e.target)) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space' && e.repeat) { e.preventDefault(); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!isRunning) startSession(); else togglePause(); }
  else if (e.code === 'ArrowLeft') { e.preventDefault(); if (isRunning) adjustEndTime(-5); }
  else if (e.code === 'ArrowRight') { e.preventDefault(); if (isRunning) adjustEndTime(5); }
});

const editButton = document.getElementById('edit');
function setEditing(on) {
  document.getElementById('phases-section').classList.toggle('editing', on);
  editButton.setAttribute('aria-pressed', on);
  editButton.lastChild.textContent = on ? ' Pronto' : ' Editar';
}
editButton.onclick = () => setEditing(editButton.getAttribute('aria-pressed') !== 'true');

function pauseButton(paused) {
  btnPause.classList.toggle('resume', paused);
  btnPause.replaceChildren((paused ? btnStart : pauseTemplate).firstElementChild.cloneNode(true), paused ? 'Retomar' : 'Pausar');
}
const pauseTemplate = btnPause.cloneNode(true);

function showTime(ms) {
  const value = Timer.format(ms);
  if (timeRemaining.textContent !== value) {
    timeRemaining.textContent = value;
    timeRemaining.classList.toggle('long', value.length > 5);
  }
}

function showPlan() {
  currentPhaseIndex = -1;
  drawPreviewArcs();
  previewHand.setAttribute('transform','rotate(0 200 200)');
  const count = getActivePhases().length;
  previewPhaseLabel.textContent = count === 1 ? '1 etapa' : count + ' etapas';
  previewPhaseLabel.style.color = '';
  timeLabel.textContent = 'Tempo total';
  statusText.textContent = 'Aguardando início';
  statusText.className = '';
  showTime(getTotalMinutes() * Timer.MINUTE);
}

// Show the estimated finish until the operator enters a fixed deadline.
function estimate() {
  if (document.activeElement === endTimeInput || statusText.classList.contains('concluded')) return;
  if (!isRunning && manualEnd === null) updateEndTimeInput(Date.now() + getTotalMinutes() * Timer.MINUTE);
  if (isPaused) updateEndTimeInput(endTimestamp + Date.now() - pausedAt);
}
if (manualEnd !== null) updateEndTimeInput(manualEnd);
estimate();
setInterval(estimate, 10000);
window.electronAPI.onMonitorsChanged(loadDisplays);
renderPhases(); loadDisplays();
