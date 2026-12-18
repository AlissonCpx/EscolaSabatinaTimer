'use strict';

// The bars are a visual cue. They never sample a microphone.
(() => {
  const $ = selector => document.querySelector(selector);
  const api = window.electronAPI;
  const meter = $('div.wave');
  const notice = $('#notice');
  const count = 40;
  for (let i = 0; i < count; i++) {
    const bar = document.createElement('i');
    bar.style.setProperty('--height', (36 + 55 * Math.abs(Math.sin(i * 2.6) * Math.cos(i * .39))) + '%');
    bar.style.setProperty('--speed', (1.05 + (i * 13 % 11) * .09) + 's');
    bar.style.animationDelay = -(i * .47) + 's';
    meter.appendChild(bar);
  }

  function draw(level, active) {
    meter.classList.toggle('moving', active);
    meter.setAttribute('aria-valuenow', level);
    meter.style.setProperty('--amplitude', .2 + .08 * level);
    Array.from(meter.children).forEach((bar, i) => {
      bar.classList.toggle('lit', i < level * count / 10);
    });
  }

  function keyName(e) {
    if (e.metaKey) return '';
    if ((e.ctrlKey || e.altKey) && /^Key[A-Z]$/.test(e.code)) {
      return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.code.slice(-1)].filter(Boolean).join(' + ');
    }
    if (e.ctrlKey || e.altKey) return '';
    if (e.key === '+' || e.code === 'NumpadAdd' || e.key === '=') return '+';
    if (e.key === '-' || e.code === 'NumpadSubtract') return '-';
    return '';
  }

  if (notice) {
    if (window !== window.top) return;
    let expiry;
    // Move to the upper corner when a large phase name needs the lower one.
    let label;
    function position() {
      const rect = label ?? { right: 0, bottom: 0 };
      const margin = Math.min(innerWidth, innerHeight) * .03;
      const overlaps = rect.right + margin * 1.5 > innerWidth - notice.offsetWidth &&
        rect.bottom + margin * 1.5 > innerHeight - notice.offsetHeight;
      notice.classList.toggle('upper', overlaps);
    }
    const observer = new ResizeObserver(position);
    observer.observe(notice);
    window.addEventListener("resize", position);
    api.onQuiet(({ mode, level, until, label: rect }) => {
      label = rect;
      clearTimeout(expiry);
      const thanks = mode === 'thanks';
      const remaining = until - Date.now();
      const show = mode === 'active' || (thanks && remaining > 0);
      notice.classList.toggle('visible', show);
      if (!show) { meter.classList.remove('moving'); return; }
      notice.classList.toggle('thanks', thanks);
      notice.querySelector('span').textContent = thanks ? 'Obrigado pelo silêncio!' : 'Um pouco de silêncio, por favor';
      draw(level, !thanks);
      position();
      if (thanks) expiry = setTimeout(() => notice.classList.remove('visible'), remaining);
    });
    return;
  }

  const storage = 'sabatina-quiet-key';
  const defaultKey = 'Ctrl + Y';
  const saved = localStorage.getItem(storage);
  const valid = /^(Ctrl( \+ Alt)?|Alt)( \+ Shift)? \+ [A-Z]$/;
  let shortcut = valid.test(saved) ? saved : defaultKey;
  let mode = 'hidden', level = 8, until = 0, expiry;
  const toggle = $('#toggle-quiet');
  const finish = $('#finish-quiet');
  const dialog = $('#keys');
  const draft = $('#combination');
  const hint = $('#quiet-hint');

  function paint() {
    const active = mode === 'active';
    const shown = mode !== 'hidden';
    draw(level, active);
    toggle.querySelector('span').textContent = shown ? 'Ocultar aviso' : 'Mostrar aviso';
    toggle.setAttribute('aria-pressed', shown);
    finish.hidden = !active;
    $('#quieter').disabled = mode === 'thanks' || (!active && level === 1);
    $('#louder').disabled = mode === 'thanks' || level === 10;
    $('#shortcut span').textContent = shortcut;
    if (!shown) hint.textContent = 'Funciona sobre outros programas, mesmo sem projetar.';
    else if (active) hint.textContent = 'Aviso visível · Nível ' + level + ' de 10. Use − para reduzir.';
    else hint.textContent = 'Agradecimento na tela por 5 segundos.';
  }

  function update(next) {
    clearTimeout(expiry);
    mode = next;
    until = 0;
    if (mode === 'thanks') {
      level = 0;
      until = Date.now() + 5000;
      expiry = setTimeout(() => update('hidden'), 5000);
    } else if (mode === 'hidden' && !level) level = 8;
    paint();
    sync();
  }

  function sync() {
    api.sendQuiet({ mode, level, until, monitor: selectedDisplayId });
  }

  function change(delta) {
    if (mode === 'thanks') return;
    level = Math.min(10, Math.max(mode === 'active' ? 0 : 1, level + delta));
    update(level === 0 ? 'thanks' : mode);
  }

  function handle(key, global = false) {
    if (!global && document.querySelector('dialog[open]')) return false;
    if (key === shortcut) toggle.click();
    else if (mode === 'active' && (key === '-' || key === '+')) change(key === '-' ? -1 : 1);
    else return false;
    return true;
  }

  toggle.onclick = () => update(mode === 'hidden' ? 'active' : 'hidden');
  finish.onclick = () => update('thanks');
  $('#quieter').onclick = () => change(-1);
  $('#louder').onclick = () => change(1);
  $('#shortcut').onclick = () => {
    draft.value = shortcut;
    $('#key-error').textContent = '';
    dialog.showModal();
  };
  $('#default-key').onclick = () => {
    draft.value = defaultKey;
    $('#key-error').textContent = '';
  };
  dialog.querySelector('form').onsubmit = async event => {
    if (event.submitter.value !== 'save') return;
    event.preventDefault();
    const key = draft.value;
    if (!await api.setQuietShortcut(key)) {
      $('#key-error').textContent = 'Atalho ocupado. Escolha outra combinação.';
      return;
    }
    dialog.close();
    shortcut = key;
    $('#shortcut').classList.remove('unavailable');
    localStorage.setItem(storage, shortcut);
    paint();
  };
  document.addEventListener('keydown', e => {
    const key = keyName(e);
    if (dialog.open) {
      if (['Tab','Escape','Enter',' '].includes(e.key)) return;
      e.preventDefault();
      if (['Control','Alt','Shift'].includes(e.key)) return;
      if (!valid.test(key) || ['Ctrl + W','Ctrl + R','Ctrl + Q','Ctrl + Shift + I','Alt + F'].includes(key)) {
        $('#key-error').textContent = 'Escolha outra combinação com Ctrl ou Alt e uma letra.';
        return;
      }
      $('#key-error').textContent = '';
      draft.value = key;
      return;
    }
    if (!key || e.target.closest?.('input, textarea, [contenteditable]')) return;
    if (e.repeat && key === shortcut) e.preventDefault();
    if (!e.repeat && handle(key)) e.preventDefault();
  });
  api.onQuietKey(key => {
    // A minimized panel can still have the appearance dialog open.
    if (dialog.open && document.hasFocus()) return;
    handle(key, true);
  });
  api.onQuietWarning(showFeedback);
  window.addEventListener('projectionchange', sync);
  api.setQuietShortcut(shortcut).then(ok => {
    if (ok) return;
    $('#shortcut').classList.add('unavailable');
    showFeedback('Atalho ocupado. Clique no atalho para alterar.');
  });
  update('hidden');
})();
