const {app, BrowserWindow, globalShortcut, screen} = require('electron');
const assert = require('node:assert/strict');
const {createQuietOverlay} = require('../overlay');
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
app.setPath('userData',require('fs').mkdtempSync(require('path').join(require('os').tmpdir(),'quiet-test-')));
app.whenReady().then(async () => {
  const warnings=[];
  const overlay = createQuietOverlay(()=>{}, text => warnings.push(text));
  const key = 'Ctrl + Alt + Shift + Y';
  try {
    assert.ok(overlay.setShortcut(key));
    assert.ok(globalShortcut.isRegistered('Ctrl+Alt+Shift+Y'));
    console.log('OK Atalho global registrado');
    const monitor = screen.getPrimaryDisplay();
    overlay.update({mode:'active',monitor:monitor.id,level:8,until:0});
    const win=BrowserWindow.getAllWindows()[0];
    for(let i=0;i<50 && !win.isVisible();i++) await wait(100);
    assert.ok(win.isVisible());
    assert.ok(win.isAlwaysOnTop());
    assert.ok(!win.isFocusable() && !win.isFocused());
    if (process.platform === 'win32') {
      // Inspect only our own HWND. Check WS_EX_TRANSPARENT and WS_EX_TOPMOST
      // without sending any mouse clicks to another application.
      const handle = win.getNativeWindowHandle().readBigUInt64LE();
      const probe = `Add-Type -Namespace Check -Name Window -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern int GetWindowLong(System.IntPtr h, int index);'
        [Check.Window]::GetWindowLong([IntPtr]${handle}, -20)`;
      const style = Number(require('node:child_process').execFileSync('powershell.exe', ['-NoProfile','-Command',probe], {windowsHide:true}).toString().trim());
      assert.equal(style & 0x28, 0x28);
      console.log('OK Janela superior com passagem de cliques');
    }
    console.log('OK Janela visível, acima das demais e sem foco', win.getBounds(), monitor.bounds);
    console.log('Teclas registradas', ['Shift+=','numadd','-','numsub','Ctrl+Up','Ctrl+Down','Ctrl+Right','Ctrl+Shift+Down'].map(k=>[k,globalShortcut.isRegistered(k)]));
    assert.deepEqual(warnings,[]);
    assert.equal(await win.webContents.executeJavaScript("Array.from(document.querySelectorAll('#notice i')).filter(bar=>Number(bar.style.opacity)>.6).length"),32);
    overlay.update({mode:'hidden',monitor:monitor.id,level:8,until:0});
    for (const key of ['Shift+=','numadd','-','numsub','Ctrl+Up','Ctrl+Down','Ctrl+Right','Ctrl+Shift+Down']) assert.ok(!globalShortcut.isRegistered(key));
    await wait(950);
    assert.ok(!win.isVisible());
    console.log('OK Aviso oculto e teclas liberadas');
  } finally {
    overlay.destroy();
  }
  assert.ok(!globalShortcut.isRegistered('Ctrl+Alt+Shift+Y'));
}).then(()=>app.exit(0),e=>{console.error(e);app.exit(1)});
