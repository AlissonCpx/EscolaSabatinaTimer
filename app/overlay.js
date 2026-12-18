'use strict';

const { BrowserWindow, screen, globalShortcut } = require('electron');
const path = require('node:path');

// One transparent surface above the chosen monitor. It has no focus, mouse
// input, taskbar entry or dependency on the timer's presentation window.
function createQuietOverlay(sendKey, report) {
  let win, state, label, ready = false, hideTimer;
  let binding = '', lastToggle = 0;
  const levels = new Set();
  const controls = [
    ['Shift+=','+'], ['numadd','+'], ['-','-'], ['numsub','-'],
    ['Ctrl+Down','-'], ['Ctrl+Up','+'], ['Ctrl+Right','model'], ['Ctrl+Shift+Down','auto']
  ];

  function target() {
    const monitors = screen.getAllDisplays();
    return monitors.find(d => d.id === state.monitor) ??
      monitors.find(d => d.id !== screen.getPrimaryDisplay().id) ?? screen.getPrimaryDisplay();
  }

  function refresh(reposition = true) {
    if (!ready || !win || !state) return;
    const monitor = target();
    if (state.mode !== 'hidden' && (reposition || !win.isVisible())) {
      win.setBounds(monitor.bounds);
      win.setAlwaysOnTop(true, 'screen-saver');
      if (!win.isVisible()) win.showInactive();
      win.moveTop();
    }
    win.webContents.send('quiet-state', {
      ...state, label: label?.monitor === monitor.id ? label : null
    });
  }

  function create() {
    win = new BrowserWindow({
      ...target().bounds,
      show: false, frame: false, transparent: true, backgroundColor: '#00000000',
      focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true,
      resizable: false, movable: false, minimizable: false, maximizable: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false,
        contextIsolation: true, nodeIntegration: false
      }
    });
    win.setIgnoreMouseEvents(true);
    win.webContents.once('did-finish-load', () => {
      ready = true;
      refresh();
    });
    win.on('closed', () => { win = null; ready = false; });
    win.loadFile(path.join(__dirname, 'overlay.html'));
  }

  function register(key, callback) {
    try { return globalShortcut.register(key, callback); }
    catch { return false; }
  }

  function setShortcut(key) {
    if (!/^(Ctrl( \+ Alt)?|Alt)( \+ Shift)? \+ [A-Z]$/.test(key)) return false;
    const accelerator = key.replaceAll(' ', '');
    if (accelerator === binding) return true;
    if (!register(accelerator, () => {
      const now = Date.now();
      if (now - lastToggle < 350) return;
      lastToggle = now;
      sendKey(key);
    })) return false;
    if (binding) globalShortcut.unregister(binding);
    binding = accelerator;
    return true;
  }

  function releaseLevels() {
    for (const key of levels) globalShortcut.unregister(key);
    levels.clear();
  }

  function update(next) {
    const wasActive = state?.mode === 'active';
    const moved = state?.monitor !== next.monitor;
    state = next;
    clearTimeout(hideTimer);
    if (next.mode !== 'active') releaseLevels();
    else if (!wasActive) {
      for (const [key, action] of controls) {
        let last = 0;
        if (register(key, () => {
          const now = Date.now();
          if ((action === 'model' || action === 'auto') && now-last < 450) return;
          last = now;
          sendKey(action);
        })) levels.add(key);
      }
      if (levels.size < controls.length) report('Alguns atalhos estão ocupados. Use os botões do painel.');
    }
    if (!win && next.mode !== 'hidden') create();
    refresh(moved);
    if (next.mode === 'hidden' && win) {
      hideTimer = setTimeout(() => win?.hide(), 800);
    }
  }

  function destroy() {
    clearTimeout(hideTimer);
    releaseLevels();
    if (binding) globalShortcut.unregister(binding);
    binding = '';
    win?.destroy();
  }
  return {
    update, setShortcut, destroy, refresh,
    setLabel(rect) { label = rect; refresh(false); }
  };
}

module.exports = { createQuietOverlay };
