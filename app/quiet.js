'use strict';

// The bars are a visual cue. They never sample a microphone.
(() => {
  const $ = selector => document.querySelector(selector);
  const api = window.electronAPI;
  const meter = $('div.wave');
  const notice = $('#notice');
  const calm = 3, initial = 8, thanksDuration = 5000;
  const {draw,stop} = QuietMeter.create(meter);

  function keyName(e) {
    if (e.metaKey) return '';
    if (e.ctrlKey && !e.altKey) {
      if (e.code === 'ArrowDown') return e.shiftKey ? 'auto' : '-';
      if (!e.shiftKey && e.code === 'ArrowUp') return '+';
      if (!e.shiftKey && e.code === 'ArrowRight') return 'model';
    }
    if ((e.ctrlKey || e.altKey) && /^Key[A-Z]$/.test(e.code)) {
      return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.code.slice(-1)].filter(Boolean).join(' + ');
    }
    if (e.ctrlKey || e.altKey) return '';
    if (e.key === '+' || e.code === 'NumpadAdd' || e.key === '=') return '+';
    if (e.key === '-' || e.code === 'NumpadSubtract') return '-';
    return '';
  }

  if (notice) {
    const preview = window !== window.top;
    if (preview) document.body.classList.add('preview');
    let style;
    let expiry;
    // Move to the upper corner when a large phase name needs the lower one.
    let label;
    function position() {
      if (!style || !notice.offsetWidth) return;
      const scale = Math.min(style.size / 100, .92 * innerHeight / notice.offsetHeight,
        .92 * innerWidth / notice.offsetWidth);
      notice.style.setProperty('--size', scale);
      const rect = label ?? { right: 0, bottom: 0 };
      const margin = Math.min(innerWidth, innerHeight) * .03;
      const overlaps = rect.right + margin * 1.5 > innerWidth - scale * notice.offsetWidth &&
        rect.bottom + margin * 1.5 > innerHeight - scale * notice.offsetHeight;
      notice.classList.toggle('upper', style.corner === 'auto' ? overlaps : style.corner.startsWith('top'));
      notice.classList.toggle('left', style.corner.endsWith('left'));
    }
    const observer = new ResizeObserver(position);
    observer.observe(notice);
    window.addEventListener("resize", position);
    function receive({ mode, level, until, model, label: rect, settings }) {
      label = rect;
      clearTimeout(expiry);
      const thanks = mode === 'thanks';
      const remaining = until - Date.now();
      const show = mode === 'active' || (thanks && (preview || remaining > 0));
      notice.classList.toggle('visible', show);
      if (!show) { stop(); return; }
      notice.classList.toggle('thanks', thanks);
      notice.dataset.model = model || 'classic';
      style = QuietSettings.normalize(model, settings);
      const {request, reply} = style;
      for (const [selector, text, hidden] of [['.request', request, thanks], ['.reply', reply, !thanks]]) {
        const part = notice.querySelector(selector);
        if (part.textContent !== text) part.textContent = text;
        part.setAttribute('aria-hidden', hidden);
      }
      draw(level, true, model);
      position();
      if (thanks && !preview) expiry = setTimeout(() => { stop(); notice.classList.remove('visible'); }, remaining);
    }
    if (preview) window.addEventListener('message', event => {
      if (event.source === window.parent && event.data?.type === 'quiet-preview') receive(event.data);
    });
    else api.onQuiet(receive);
    return;
  }

  const storage = 'sabatina-quiet-key';
  const defaultKey = 'Ctrl + Y';
  const saved = localStorage.getItem(storage);
  const valid = /^(Ctrl( \+ Alt)?|Alt)( \+ Shift)? \+ [A-Z]$/;
  let shortcut = valid.test(saved) ? saved : defaultKey;
  let mode = 'hidden', level = initial, until = 0, expiry;
  const modelKey = 'sabatina-quiet-model';
  const models = QuietMeter.models;
  let model = localStorage.getItem(modelKey);
  if (!models.includes(model)) model = models[0];
  let preferences = QuietSettings.load();
  QuietSettings.setup(() => model, () => preferences, next => {
    preferences = next;
    sync();
  });
  const auto = $('#auto-quiet');
  let interval;
  const toggle = $('#toggle-quiet');
  const finish = $('#finish-quiet');
  const dialog = $('#keys');
  const draft = $('#combination');
  const hint = $('#quiet-hint');

  function paint() {
    const active = mode === 'active';
    const shown = mode !== 'hidden';
    draw(level, shown, model);
    document.querySelectorAll('#models button').forEach(button => {
      button.setAttribute('aria-pressed', button.dataset.model === model);
    });
    auto.hidden = !active;
    auto.textContent = interval ? 'Parar redução' : 'Reduzir aos poucos';
    toggle.querySelector('span').textContent = shown ? 'Ocultar aviso' : 'Mostrar aviso';
    toggle.setAttribute('aria-pressed', shown);
    finish.hidden = !active;
    $('#quieter').disabled = mode === 'thanks' || (!active && level <= calm + 1);
    $('#louder').disabled = mode === 'thanks' || level === 10;
    $('#shortcut span').textContent = shortcut;
    if (!shown) hint.textContent = 'Clique no atalho para ver os controles por teclado.';
    else if (interval) hint.textContent = 'Nível ' + level + ' de 10 · Redução automática até o nível 3.';
    else if (active) hint.textContent = 'Nível ' + level + ' de 10 · Ao chegar a ' + calm + ', o aviso agradece.';
    else hint.textContent = 'Agradecimento na tela por 5 segundos.';
  }

  function update(next) {
    clearTimeout(expiry);
    if (next !== 'active') stopAuto();
    mode = next;
    until = 0;
    if (mode === 'thanks') {
      level = calm;
      until = Date.now() + thanksDuration;
      expiry = setTimeout(() => update('hidden'), thanksDuration);
    } else if (mode === 'hidden' && level <= calm) level = initial;
    paint();
    sync();
  }

  function sync() {
    api.sendQuiet({ mode, level, until, model, settings: preferences[model], monitor: selectedDisplayId });
  }

  function setModel(next) {
    model = next;
    localStorage.setItem(modelKey, model);
    paint();
    sync();
  }
  document.querySelectorAll('#models button').forEach(button => {
    button.onclick = () => setModel(button.dataset.model);
  });

  function stopAuto() {
    clearInterval(interval);
    interval = null;
  }
  auto.onclick = () => {
    if (mode !== 'active') return;
    if (interval) stopAuto();
    else interval = setInterval(() => change(-1, true), 3000);
    paint();
  };

  function change(delta, automatic = false) {
    if (!automatic) stopAuto();
    if (mode === 'thanks') return;
    level = Math.min(10, Math.max(mode === 'active' ? calm : calm + 1, level + delta));
    update(level <= calm ? 'thanks' : mode);
  }

  function handle(key, global = false) {
    if (!global && document.querySelector('dialog[open]')) return false;
    if (key === shortcut) {
      if (mode !== 'thanks') update(mode === 'active' ? 'thanks' : 'active');
    }
    else if (mode === 'active' && key === 'auto') auto.click();
    else if (mode === 'active' && key === 'model') setModel(models[(models.indexOf(model)+1)%models.length]);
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
    if (e.repeat && [shortcut, 'auto', 'model'].includes(key)) e.preventDefault();
    if (!e.repeat && handle(key)) e.preventDefault();
  });
  api.onQuietKey(key => {
    // A minimized panel can still have the appearance dialog open.
    if ((dialog.open || $('#quiet-editor').open) && document.hasFocus()) return;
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
