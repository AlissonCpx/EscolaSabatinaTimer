const {app, BrowserWindow, globalShortcut}=require('electron');
const assert=require('node:assert/strict');
const path=require('path');
const fs=require('fs');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const root=path.resolve('dist/win-unpacked/resources/app.asar');
app.setAppPath(root);app.setPath('userData',fs.mkdtempSync(path.join(require('os').tmpdir(),'sabatina-smoke-')));
// Exercise registered callbacks without injecting keystrokes into unrelated apps.
const keys = new Map();
const nativeRegister = globalShortcut.register.bind(globalShortcut);
globalShortcut.register = (key, callback) => {
  // The operator may still have another version running with Ctrl+Y.
  if (!nativeRegister(key,callback)) {
    if (key !== 'Ctrl+Y' || !nativeRegister('Ctrl+Alt+Shift+Y', callback)) return false;
    console.log('Teste isolado com Ctrl+Alt+Shift+Y');
  }
  keys.set(key,callback);
  return true;
};
async function until(test) {
  for(let i=0;i<80;i++){if(test())return; await wait(100)}
  throw Error('Timeout: '+test);
}
app.once('browser-window-created',(_,panel)=>{
  panel.once('show',()=>panel.minimize());
  panel.webContents.once('did-finish-load',async()=>{
    try{
      panel.minimize();
      await until(()=>keys.has('Ctrl+Y') && panel.isMinimized());
      assert.equal(BrowserWindow.getAllWindows().length,1);
      console.log('OK Painel minimizado sem projeção');
      keys.get('Ctrl+Y')();
      const overlay=()=>BrowserWindow.getAllWindows().find(w=>w!==panel && w.isVisible());
      await until(()=>overlay());
      const notice=overlay();
      await wait(400);
      const status=()=>notice.webContents.executeJavaScript("document.querySelector('.wave').getAttribute('aria-valuenow')");
      assert.equal(await status(),'8');
      console.log('OK Ativação pelo callback registrado no Windows');
      keys.get('numsub')();
      await wait(200);
      assert.equal(await status(),'7');
      keys.get('Shift+=')();
      await wait(200);
      assert.equal(await status(),'8');
      assert.ok(panel.isMinimized());
      console.log('OK Ajustes com painel minimizado');
      keys.get('Ctrl+Right')();
      keys.get('Ctrl+Down')();
      await wait(250);
      assert.equal(await status(),'7');
      assert.equal(await notice.webContents.executeJavaScript("document.querySelector('#notice').dataset.model"),'serene');
      keys.get('Ctrl+Up')();
      await wait(250);
      assert.equal(await status(),'8');
      console.log('OK Modelo e nível por atalho global');
      for(let i=0;i<4;i++){keys.get('-')();await wait(70)}
      keys.get('Ctrl+Shift+Down')();
      await wait(3300);
      assert.equal(await status(),'3');
      assert.ok(!globalShortcut.isRegistered('-'));
      await until(()=>!notice.isVisible());
      assert.ok(panel.isMinimized());
      console.log('OK Agradecimento encerra sem restaurar painel');
      keys.get('Ctrl+Y')();
      await until(()=>notice.isVisible());
      await wait(400);
      keys.get('Ctrl+Y')();
      await until(()=>!globalShortcut.isRegistered('numadd'));
      assert.equal(await status(),'3');
      await until(()=>!notice.isVisible());
      console.log('OK Atalho agradece e fecha automaticamente');
      app.quit();
    }catch(error){console.error(error);app.exit(1)}
  });
});
require(path.join(root,'main.js'));
setTimeout(()=>app.exit(1),35000);
