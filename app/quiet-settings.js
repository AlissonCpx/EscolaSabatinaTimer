'use strict';

const QuietSettings = (() => {
  const key = 'sabatina-quiet-appearance';
  const defaults = {
    classic: ['Um pouco de silêncio, por favor', 'Obrigado pelo silêncio!'],
    serene: ['Um momento de reverência', 'Obrigado pela reverência!'],
    ja: ['Silêncio, por favor', 'Obrigado pelo silêncio!']
  };
  const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

  function normalize(model, value) {
    const [request, reply] = Object.hasOwn(defaults, model) ? defaults[model] : defaults.classic;
    const message = (text, fallback) => typeof text === 'string' && text.length <= 80 && text.trim() ? text.trim() : fallback;
    return {
      corner: corners.includes(value?.corner) ? value.corner : 'auto',
      size: Number.isInteger(value?.size) && value.size >= 70 && value.size <= 160 && value.size % 5 === 0 ? value.size : 100,
      request: message(value?.request, request),
      reply: message(value?.reply, reply)
    };
  }

  function load() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Use defaults for damaged data. */ }
    return Object.fromEntries(Object.keys(defaults).map(model => [model, normalize(model, saved?.[model])]));
  }

  function setup(currentModel, preferences, apply) {
    const $ = id => document.getElementById(id);
    const dialog = $('quiet-editor');
    const frame = $('qe-preview');
    const fields = ['corner', 'size', 'request', 'reply'];
    let draft, model, mode;
    const buttons = Array.from(document.querySelectorAll('#models button'), original => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = original.textContent;
      button.dataset.model = original.dataset.model;
      button.onclick = () => select(button.dataset.model);
      $('qe-models').append(button);
      return button;
    });

    function preview(next = mode) {
      if (!dialog.open) return;
      mode = next;
      $('qe-active').setAttribute('aria-pressed', mode === 'active');
      $('qe-thanks').setAttribute('aria-pressed', mode === 'thanks');
      $('qe-percent').value = draft[model].size + '%';
      frame.contentWindow.postMessage({
        type: 'quiet-preview', model, mode, level: mode === 'thanks' ? 3 : 8, settings: draft[model]
      }, '*');
    }

    function select(next) {
      model = next;
      for (const button of buttons) button.setAttribute('aria-pressed', button.dataset.model === model);
      for (const field of fields) $('qe-' + field).value = draft[model][field];
      const base = normalize(model);
      $('qe-request').placeholder = base.request;
      $('qe-reply').placeholder = base.reply;
      preview();
    }

    for (const field of fields) {
      const input = $('qe-' + field);
      input.oninput = input.onchange = () => {
        draft[model][field] = field === 'size' ? input.valueAsNumber : input.value;
        preview();
      };
    }
    $('qe-request').onfocus = $('qe-active').onclick = () => preview('active');
    $('qe-reply').onfocus = $('qe-thanks').onclick = () => preview('thanks');
    $('qe-reset').onclick = () => {
      draft[model] = normalize(model);
      select(model);
    };
    $('custom-quiet').onclick = () => {
      draft = structuredClone(preferences());
      mode = 'active';
      dialog.showModal();
      select(currentModel());
    };
    frame.onload = () => preview();
    $('qe-cancel').onclick = () => dialog.close();
    dialog.onclose = () => {
      if (!dialog.open) frame.contentWindow.postMessage({type: 'quiet-preview', mode: 'hidden'}, '*');
    };
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      for (const name of Object.keys(draft)) draft[name] = normalize(name, draft[name]);
      localStorage.setItem(key, JSON.stringify(draft));
      apply(draft);
      dialog.close();
    };
  }
  return { normalize, load, setup };
})();
if (typeof module !== 'undefined') module.exports = QuietSettings;
