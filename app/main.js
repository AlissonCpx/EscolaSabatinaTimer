/**
 * Escola Sabatina Timer — Main Process
 * @author Alisson Andrade
 * @license MIT
 */
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
if (process.platform === 'win32') app.setAppUserModelId('com.escolasabatina.timer');

let controlWindow = null;
let displayWindow = null;
let quietVisible = false;
let timerActive = false;
const enableUpdates = app.isPackaged && process.platform === 'win32';
if (enableUpdates) {
  require('./updates').registerUpdates(require('electron'), () => controlWindow,
    () => Boolean(displayWindow || timerActive || quietVisible || !controlWindow?.isFocused()));
}
ipcMain.on('timer-ended', event => {
  if (event.sender === controlWindow?.webContents) timerActive = false;
});

// Current timer state (kept in main process so display can sync on open)
let currentTimerState = null;
const { createQuietOverlay } = require('./overlay');
const overlay = createQuietOverlay(
  key => controlWindow?.webContents.send('quiet-key', key),
  message => controlWindow?.webContents.send('quiet-warning', message)
);

// === Get available displays ===
function getDisplays() {
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    index: i,
    label: d.label || `Monitor ${i + 1}`,
    bounds: d.bounds,
    size: d.size,
    isPrimary: d.id === screen.getPrimaryDisplay().id,
    resolution: `${d.size.width}x${d.size.height}`
  }));
}

// === Create control window ===
function createControlWindow() {
  const primary = screen.getPrimaryDisplay();

  controlWindow = new BrowserWindow({
    width: Math.min(1140, primary.workArea.width),
    height: Math.min(858, primary.workArea.height),
    x: primary.workArea.x + Math.max(0, Math.floor((primary.workArea.width - 1140) / 2)),
    y: primary.workArea.y + Math.max(0, Math.floor((primary.workArea.height - 858) / 2)),
    resizable: true,
    minimizable: true,
    maximizable: true,
    autoHideMenuBar: true,
    title: 'Escola Sabatina — Controle',
    backgroundColor: '#111827',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      additionalArguments: enableUpdates ? ['--sabatina-updates'] : [],
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  controlWindow.loadFile('control.html');
  controlWindow.on('closed', () => {
    controlWindow = null;
    overlay.destroy();
    if (displayWindow) {
      displayWindow.close();
      displayWindow = null;
    }
  });
}

// === Create or reposition display window ===
function createDisplayWindow(displayId) {
  const displays = screen.getAllDisplays();
  const targetDisplay = displays.find(d => d.id === displayId) || screen.getPrimaryDisplay();
  const { x, y, width, height } = targetDisplay.bounds;

  // Close existing display window if any
  if (displayWindow) {
    displayWindow.close();
    displayWindow = null;
  }

  displayWindow = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    icon: path.join(__dirname, 'icon.png'),
    resizable: false,
    movable: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#0a0e1a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const win = displayWindow;
  win.webContents.once('did-finish-load', () => {
    if (displayWindow !== win) return;
    if (currentTimerState) win.webContents.send('timer-command', currentTimerState);
    win.show();
    win.setFullScreen(true);
    controlWindow?.focus();
    overlay.refresh();
  });
  win.on('closed', () => {
    if (displayWindow !== win) return;
    displayWindow = null;
    overlay.setLabel(null);
    controlWindow?.webContents.send('display-closed');
  });
  win.loadFile('display.html');
}

// Keep the manual cue independent of clock and appearance updates.
ipcMain.on('quiet-state', (event, state) => {
  if (event.sender !== controlWindow?.webContents) return;
  quietVisible = state.mode !== 'hidden';
  overlay.update(state);
});
ipcMain.handle('quiet-shortcut', (event, key) =>
  event.sender === controlWindow?.webContents && overlay.setShortcut(key)
);
ipcMain.on('quiet-label', (event, rect) => {
  if (event.sender !== displayWindow?.webContents) return;
  overlay.setLabel({ ...rect, monitor: screen.getDisplayMatching(displayWindow.getBounds()).id });
});

// === IPC Handlers ===

// Send list of displays to control window
ipcMain.handle('get-displays', () => {
  return getDisplays();
});

// Open display on selected monitor
ipcMain.handle('open-display', (event, displayId) => {
  createDisplayWindow(displayId);
  return true;
});

// Close display window
ipcMain.handle('close-display', () => {
  if (displayWindow) {
    displayWindow.close();
  }
  return true;
});

// Forward timer commands from control to display
ipcMain.on('timer-command', (event, command) => {
  if (event.sender !== controlWindow?.webContents) return;
  if (command.type !== 'style') timerActive = command.type === 'start';
  currentTimerState = command.type === 'style'
    ? { ...(currentTimerState ?? { type: 'reset' }), appearance: command.appearance }
    : command;
  if (displayWindow && !displayWindow.webContents.isLoadingMainFrame()) {
    displayWindow.webContents.send('timer-command', command);
  }
});

// Get current timer state (for display to request on open)
ipcMain.handle('get-timer-state', () => {
  return currentTimerState;
});

// === App lifecycle ===
app.whenReady().then(() => {
  createControlWindow();

  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(event, () => {
      overlay.refresh();
      controlWindow?.webContents.send('monitors-changed');
    });
  }
  app.on('will-quit', overlay.destroy);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createControlWindow();
    }
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
