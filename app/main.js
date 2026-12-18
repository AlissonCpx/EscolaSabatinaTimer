/**
 * Escola Sabatina Timer — Main Process
 * @author Alisson Andrade
 * @license MIT
 */
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');

let controlWindow = null;
let displayWindow = null;

// Current timer state (kept in main process so display can sync on open)
let currentTimerState = null;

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
    width: 600,
    height: Math.min(950, primary.workArea.height - 10),
    x: primary.bounds.x + 50,
    y: primary.workArea.y + 10,
    resizable: true,
    minimizable: true,
    maximizable: true,
    autoHideMenuBar: true,
    title: 'Escola Sabatina — Controle',
    backgroundColor: '#111827',
    icon: path.join(__dirname, 'logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  controlWindow.loadFile('control.html');
  controlWindow.on('closed', () => {
    controlWindow = null;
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
  });
  win.on('closed', () => {
    if (displayWindow !== win) return;
    displayWindow = null;
    controlWindow?.webContents.send('display-closed');
  });
  win.loadFile('display.html');
}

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

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createControlWindow();
    }
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
