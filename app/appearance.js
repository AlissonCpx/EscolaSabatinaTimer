'use strict';

const Appearance = (() => {
  const defaults = {
    title: 'ESCOLA SABATINA', background: '#080c14', mode: 'analog',
    titleSize: 100, clockSize: 100, phaseSize: 100, countdownSize: 100,
    logo: true, progress: true, landscape: true, motion: true
  };

  function normalize(value) {
    const style = { ...defaults };
    if (typeof value?.title === 'string') style.title = value.title.slice(0, 60);
    if (/^#[0-9a-f]{6}$/i.test(value?.background)) style.background = value.background;
    if (['analog', 'digital', 'ring'].includes(value?.mode)) style.mode = value.mode;
    for (const key of ['titleSize', 'clockSize', 'phaseSize', 'countdownSize']) {
      if (Number.isFinite(value?.[key])) style[key] = Math.min(140, Math.max(60, value[key]));
    }
    for (const key of ['logo', 'progress', 'landscape', 'motion']) {
      if (typeof value?.[key] === 'boolean') style[key] = value[key];
    }
    return style;
  }

  function luminance(color) {
    const [r, g, b] = color.match(/\w\w/g).map(hex => {
      const v = parseInt(hex, 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  let background = defaults.background;
  function legible(color) {
    const a = luminance(background);
    const b = luminance(color);
    if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 3) return color;
    return a > 0.179 ? '#000000' : '#ffffff';
  }

  function apply(value) {
    const style = normalize(value);
    const redraw = background !== style.background || document.body.classList.contains('scenic') !== style.landscape;
    background = style.background;
    const body = document.body;
    body.dataset.mode = style.mode;
    body.classList.toggle('scenic', style.landscape);
    body.classList.toggle('still', !style.motion);
    body.classList.toggle('light', luminance(background) > .179);
    body.style.backgroundColor = background;
    body.style.color = luminance(background) > 0.179 ? '#000000' : '#ffffff';
    body.style.setProperty('--background', background);
    for (const key of ['titleSize', 'clockSize', 'phaseSize', 'countdownSize']) {
      body.style.setProperty('--' + key, style[key] / 100);
    }
    if (redraw) window.dispatchEvent(new Event('landscapechange'));
    document.getElementById('header-text').textContent = style.title;
    document.querySelector('#header img').hidden = !style.logo;
    document.getElementById('header').hidden = !style.title && !style.logo;
    document.getElementById('progress-container').hidden = !style.progress;
  }
  return { defaults, normalize, legible, apply };
})();
