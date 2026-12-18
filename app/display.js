'use strict';

const CX = 200, CY = 200, R = 170;

let phases = [];
let transition = null;

let startTimestamp = null;
let endTimestamp = null;
let pausedAt = null;
let isRunning = false;
let isPaused = false;
let animFrameId = null;
let currentPhaseIndex = -1;

const arcsGroup = document.getElementById('arcs-group');
const glowGroup = document.getElementById('glow-group');
const dotsGroup = document.getElementById('dots-group');
const clockHand = document.getElementById('clock-hand');
const stage = document.getElementById('stage');
const stageIndex = document.getElementById('stage-index');
let shownPhase = -1;
const phaseLabel = document.getElementById('phase-label');
const waitingLabel = document.getElementById('waiting-label');
const progressBar = document.getElementById('progress-bar');
const phaseTimer = document.getElementById('phase-timer');
const svgDefs = document.getElementById('svg-defs');

// Options from control panel
let showPhaseTimer = false;
let playSoundOnEnd = false;

// Smooth fade for time adjustments
let fadeTimer = null;
function smoothFadeUpdate() {
  if (!showPhaseTimer || reducedMotion.matches || document.body.classList.contains('still')) return;
  // Fade out
  phaseTimer.classList.add('fading');
  if (fadeTimer) clearTimeout(fadeTimer);
  // Fade back in after the adjustment
  fadeTimer = setTimeout(() => {
    phaseTimer.classList.remove('fading');
    fadeTimer = null;
  }, 350);
}

// Web Audio for gentle chime
let audioCtx = null;
function playChime() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const now = audioCtx.currentTime;
  // Three soft notes: C5, E5, G5 — gentle sine wave
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, now + i * 0.4);
    gain.gain.linearRampToValueAtTime(0.15, now + i * 0.4 + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.4 + 1.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + i * 0.4);
    osc.stop(now + i * 0.4 + 1.3);
  });
}

// Create glow filter for a given color
function ensureGlowFilter(color) {
  const id = 'glow-' + color.replace('#', '');
  if (document.getElementById(id)) return `url(#${id})`;
  const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
  filter.setAttribute('id', id);
  filter.setAttribute('x', '-50%');
  filter.setAttribute('y', '-50%');
  filter.setAttribute('width', '200%');
  filter.setAttribute('height', '200%');
  const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur');
  blur.setAttribute('stdDeviation', '8');
  blur.setAttribute('result', 'blur');
  const flood = document.createElementNS('http://www.w3.org/2000/svg', 'feFlood');
  flood.setAttribute('flood-color', color);
  flood.setAttribute('flood-opacity', '0.4');
  const composite = document.createElementNS('http://www.w3.org/2000/svg', 'feComposite');
  composite.setAttribute('in2', 'blur');
  composite.setAttribute('operator', 'in');
  const merge = document.createElementNS('http://www.w3.org/2000/svg', 'feMerge');
  const mn1 = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode');
  const mn2 = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode');
  mn2.setAttribute('in', 'SourceGraphic');
  merge.appendChild(mn1);
  merge.appendChild(mn2);
  filter.appendChild(blur);
  filter.appendChild(flood);
  filter.appendChild(composite);
  filter.appendChild(merge);
  svgDefs.appendChild(filter);
  return `url(#${id})`;
}

// ESC to close
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    window.electronAPI?.closeDisplay();
  }
});

function getActivePhases() {
  return phases.filter(p => p.enabled);
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  if (endAngle - startAngle >= 359.9) endAngle = startAngle + 359.9;
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = (endAngle - startAngle) > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

function drawArcs() {
  arcsGroup.innerHTML = '';
  glowGroup.innerHTML = '';
  dotsGroup.innerHTML = '';
  if (!startTimestamp || !endTimestamp) return;

  const totalSeconds = (endTimestamp - startTimestamp) / 1000;
  if (totalSeconds <= 0) return;

  const active = getActivePhases();
  let angleOffset = 0;

  active.forEach((phase, i) => {
    const phaseAngle = Timer.arcAngle(phase, i === active.length - 1, endTimestamp - startTimestamp, angleOffset);
    const gap = active.length === 1 ? 0 : Math.min(3, phaseAngle * .24);
    const startAngle = angleOffset + gap;
    const endAngle = angleOffset + phaseAngle - gap;

    if (i === currentPhaseIndex) {
      const glowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      glowPath.setAttribute('d', describeArc(CX, CY, R, startAngle, endAngle));
      glowPath.setAttribute('stroke', phase.color);
      glowPath.setAttribute('filter', ensureGlowFilter(phase.color));
      glowPath.classList.add('phase-glow', 'active');
      glowGroup.appendChild(glowPath);
    }

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', describeArc(CX, CY, R, startAngle, endAngle));
    path.setAttribute('stroke', phase.color);
    path.classList.add('phase-arc');
    path.dataset.index = i;

    if (i === currentPhaseIndex) path.classList.add('active');
    else if (i < currentPhaseIndex) path.classList.add('completed');

    arcsGroup.appendChild(path);

    if (i > 0) {
      const dotPos = polarToCartesian(CX, CY, R, angleOffset);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', dotPos.x);
      dot.setAttribute('cy', dotPos.y);
      dot.setAttribute('r', '3');
      dot.classList.add('phase-dot');
      dotsGroup.appendChild(dot);
    }

    angleOffset += phaseAngle;
  });

  const endDotPos = polarToCartesian(CX, CY, R, 360);
  const endDot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  endDot.setAttribute('cx', endDotPos.x);
  endDot.setAttribute('cy', endDotPos.y);
  endDot.setAttribute('r', '3');
  endDot.classList.add('phase-dot');
  dotsGroup.appendChild(endDot);
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const digital = document.getElementById('digital');
function updateDisplay() {
  if (!isRunning) return;
  const now = pausedAt ?? Date.now();
  const duration = endTimestamp - startTimestamp;
  const elapsed = Math.max(0, now - startTimestamp);
  const visual = document.body.classList.contains('still') || reducedMotion.matches
    ? duration : Timer.visualEnd(endTimestamp, transition, now) - startTimestamp;
  const angle = Math.min(elapsed / visual, 1) * 360;
  clockHand.setAttribute('transform', `rotate(${angle} ${CX} ${CY})`);
  const formatted = Timer.format(duration - elapsed);
  if (digital.textContent !== formatted) {
    digital.textContent = formatted;
    digital.classList.toggle('long', formatted.length > 5);
  }
  const active = getActivePhases();
  const info = Timer.position(active, elapsed, duration);
  if (info.index !== currentPhaseIndex) {
    currentPhaseIndex = info.index;
    drawArcs();
    updatePhaseLabel();
  }
  if (elapsed >= duration) return concludeSession();
  progressBar.style.width = (info.progress * 100) + '%';
  const countdown = showPhaseTimer ? Timer.format(info.remaining) : '';
  if (phaseTimer.textContent !== countdown) phaseTimer.textContent = countdown;
}

function updatePhaseLabel() {
  const active = getActivePhases();
  if (currentPhaseIndex >= 0 && currentPhaseIndex < active.length) {
    phaseLabel.textContent = active[currentPhaseIndex].name;
    const color = Appearance.legible(active[currentPhaseIndex].color);
    progressBar.style.backgroundColor = color;
    phaseTimer.style.color = 'color-mix(in srgb,' + color + ' 70%, currentColor)';
    stageIndex.textContent = 'ETAPA ' + (currentPhaseIndex + 1) + ' DE ' + active.length;
    if (shownPhase !== currentPhaseIndex) {
      shownPhase = currentPhaseIndex;
      progressBar.style.transition = 'none';
      progressBar.style.width = '0%';
      stage.classList.remove('entering');
      void stage.offsetWidth;
      stage.classList.add('entering');
      progressBar.style.transition = '';
    }
    phaseLabel.classList.add('visible');
    waitingLabel.style.display = 'none';
  } else {
    phaseLabel.classList.remove('visible');
  }
}

function concludeSession() {
  isRunning = false;
  if (animFrameId) cancelAnimationFrame(animFrameId);
  shownPhase = -1;
  document.body.classList.add('concluded');
  phaseLabel.textContent = 'Concluído';
  phaseLabel.style.color = '';
  phaseLabel.classList.add('visible');
  waitingLabel.style.display = 'none';
  progressBar.style.width = '100%';
  progressBar.style.backgroundColor = '#F5C842';
  clockHand.setAttribute('transform', `rotate(360 ${CX} ${CY})`);
  if (showPhaseTimer) {
    phaseTimer.textContent = '00:00';
    phaseTimer.style.color = Appearance.legible('#F5C842');
  }
  if (playSoundOnEnd) playChime();
}

function tick() {
  if (!isRunning || isPaused) return;
  updateDisplay();
  animFrameId = requestAnimationFrame(tick);
}

function resetDisplay() {
  isRunning = false;
  isPaused = false;
  startTimestamp = null;
  endTimestamp = null;
  pausedAt = null;
  currentPhaseIndex = -1;
  transition = null;
  if (animFrameId) cancelAnimationFrame(animFrameId);
  arcsGroup.innerHTML = '';
  glowGroup.innerHTML = '';
  dotsGroup.innerHTML = '';
  clockHand.setAttribute('transform', `rotate(0 ${CX} ${CY})`);
  phaseLabel.classList.remove('visible');
  phaseLabel.textContent = '';
  waitingLabel.style.display = 'block';
  progressBar.style.width = '0%';
  phaseTimer.textContent = '';
  document.body.classList.remove('concluded');
  document.body.classList.add('waiting');
  document.getElementById('clock-container').classList.remove('reveal');
  shownPhase = -1;
}

function receive(command) {
  if (command.appearance) Appearance.apply(command.appearance);
  if (command.type === 'style') {
    if (isRunning) { updatePhaseLabel(); updateDisplay(); }
    return;
  }
  if (command.type === 'reset') {
    resetDisplay();
    digital.textContent = '--:--';
    return;
  }
  if (command.type !== 'start') return;
  cancelAnimationFrame(animFrameId);
  ({ startTimestamp, endTimestamp, phases, transition, pausedAt, isPaused,
    showPhaseTimer, playSoundOnEnd } = command);
  // Opening an already finished projection must not replay the chime.
  if ((pausedAt ?? Date.now()) >= endTimestamp || window !== window.top) playSoundOnEnd = false;
  isRunning = true;
  currentPhaseIndex = -1;
  document.body.classList.remove('concluded', 'waiting');
  document.getElementById('clock-container').classList.add('reveal');
  phaseTimer.hidden = !showPhaseTimer;
  if (command.reason === 'adjust') smoothFadeUpdate();
  if (isPaused) updateDisplay();
  else tick();
}

Appearance.apply(Appearance.defaults);
if (window === window.top) window.electronAPI.onTimerCommand(receive);
else window.addEventListener('message', event => {
  if (event.source === window.parent) receive(event.data);
});

if (window === window.top) {
  const observer = new ResizeObserver(() => {
    const { right, bottom, top } = phaseLabel.getBoundingClientRect();
    window.electronAPI.sendQuietLabel({ right, bottom, top });
  });
  for (const el of [phaseLabel, document.body, document.getElementById('clock-container')]) observer.observe(el);
}
