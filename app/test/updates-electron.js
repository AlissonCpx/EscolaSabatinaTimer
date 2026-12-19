'use strict';
const electron = require('electron');
const { app, BrowserWindow, ipcMain, session } = electron;
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const os = require('node:os');
const root = path.resolve(process.env.UPDATE_APP || path.join(__dirname, '..'));
const {version} = require(path.join(root,'package.json'));
const old = process.env.PREVIOUS_APP ? path.resolve(process.env.PREVIOUS_APP) : root;
const {registerUpdates, backup, recovery} = require(path.join(root, 'updates.js'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'sabatina-updates-'));
app.setPath('userData', dir);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
app.on('window-all-closed', () => {});
let win;
const run = code => win.webContents.executeJavaScript(code);
const click = id => run("document.getElementById('" + id + "').click()");
const data = {
  'sabatina-phases':JSON.stringify([{name:'Louvor',minutes:8,color:'#abcdef',enabled:false},
    {name:'Estudo & oração',minutes:42,color:'#765432',enabled:true}]),
  'sabatina-appearance':JSON.stringify({title:'Sábado',mode:'ring',background:'#123456',logo:false,
    motion:false,progress:false,landscape:false,clockSize:120,countdownSize:95,titleSize:80,phaseSize:135}),
  'sabatina-selected-monitor':'32',
  'sabatina-options':JSON.stringify({playSoundOnEnd:true,showPhaseTimer:false}),
  'sabatina-quiet-key':'Ctrl + K',
  'sabatina-quiet-model':'ja',
  'sabatina-quiet-appearance':JSON.stringify(Object.fromEntries(['ja','classic','serene'].map((m,i)=>
    [m,{size:110+i*5,corner:'top-left',request:'Silêncio '+m,reply:'Obrigado '+m}])))
};
const release = {tag_name:'v1.8.0',body:'- Novas cores\n- Mais opções de relógio',
  assets:['latest.yml','EscolaSabatinaTimer-Instalador-1.8.0.exe'].map(name => ({
    state:'uploaded', name, digest:'sha256:'+'0'.repeat(64),
    browser_download_url:'https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/download/v1.8.0/'+name
  }))};
let offline = false;
let calls = 0;
registerUpdates({app:{getPath:()=>dir,getVersion:()=> version}, ipcMain,net:{
  fetch: async () => {
    calls++;
    if (offline) throw Error('offline');
    return {ok:true,json:async()=>release};
  }
}},()=>win,()=>false);
ipcMain.handle('get-displays',()=>[{id:32,label:'Projetor',resolution:'1920x1080'}]);
ipcMain.handle('quiet-shortcut',()=>true);
ipcMain.handle('open-display',()=>true);
ipcMain.handle('close-display',()=>true);

async function load(folder, updates) {
  win = new BrowserWindow({show:false,width:1120,height:790,useContentSize:true,
    webPreferences:{offscreen:true,preload:path.join(folder,'preload.js'),backgroundThrottling:false,
      additionalArguments:updates?['--sabatina-updates']:[]}});
  await win.loadURL(require('node:url').pathToFileURL(path.join(folder,'control.html')).href);
  await wait(180);
}
async function close() {
  await session.defaultSession.flushStorageData();
  win.destroy();
}
async function checkSettings() {
  for (const [key,value] of Object.entries(data)) assert.equal(await run("localStorage.getItem('"+key+"')"),value,key);
  assert.deepEqual(await run('[phases,appearance,options,selectedDisplayId,QuietSettings.load()]'),
    [JSON.parse(data['sabatina-phases']),JSON.parse(data['sabatina-appearance']),JSON.parse(data['sabatina-options']),32,JSON.parse(data['sabatina-quiet-appearance'])]);
  assert.equal(await run("document.querySelector('#shortcut span').textContent"),'Ctrl + K');
  assert.equal(await run("document.querySelector('#models [aria-pressed=true]').dataset.model"),'ja');
}

async function test() {
  await load(old,false);
  await run('Object.assign(localStorage,'+JSON.stringify(data)+');void 0');
  await close();
  await load(old,false);
  await checkSettings();
  await close();
  await load(root,true);
  await checkSettings();
  console.log('OK Preferências mantidas entre',require(path.join(old,'package.json')).version,'e',require(path.join(root,'package.json')).version);
  const pending = "document.querySelector('#update-open').classList.contains('pending')";
  assert.equal(calls,1);
  assert.equal(await run(pending),true);
  assert.equal(await run("document.querySelector('#updates').open"),false);
  const icon = "document.getElementById('update-open')";
  assert.equal(await run(icon + ".innerText.trim()"), '');
  assert.match(await run(icon + ".getAttribute('aria-label')"), /1\.8\.0/);
  assert.equal(await run(icon + ".querySelector('svg').getBoundingClientRect().width"),18);
  if (process.env.UPDATE_SHOTS) {
    await wait(300);
    fs.writeFileSync(path.join(process.env.UPDATE_SHOTS,'indicador.png'),(await win.webContents.capturePage()).toPNG());
  }
  await click('btn-start');
  await click('btn-pause');
  assert.equal(await run(pending),false);
  await click('update-open');
  assert.equal(await run("document.querySelector('#update-action').disabled"),true);
  await click('update-close');
  await click('btn-reset');
  await click('btn-open-display');
  await wait(60);
  assert.equal(await run(pending),false);
  await click('btn-close-display');
  await wait(60);
  await click('toggle-quiet');
  assert.equal(await run(pending),false);
  await click('toggle-quiet');
  assert.equal(await run(pending),true);
  console.log('OK Proteção na pausa, na projeção e no aviso');
  await click('update-open');
  assert.equal(await run("document.querySelector('#updates').open && document.querySelector('#update-open').offsetWidth > 0"),true);
  if(process.env.UPDATE_SHOTS){
    await wait(400);
    fs.writeFileSync(path.join(process.env.UPDATE_SHOTS,'atualizacoes.png'),(await win.webContents.capturePage()).toPNG());
  }
  await click('update-later');
  assert.equal(await run(pending),false);
  assert.equal(await run(icon + ".getAttribute('aria-label')"), 'Verificar atualizações');
  assert.equal(calls,1);
  await run("localStorage.setItem('sabatina-manual-end',String(Date.now()+60000))");
  const saved = await run('({...localStorage})');
  backup(path.join(dir,'backups'),version,saved);
  assert.deepEqual(recovery(path.join(dir,'backups')),saved);
  await run('localStorage.clear()');
  await close();
  offline = true;
  await load(root,true);
  await checkSettings();
  assert.equal(await run("localStorage.getItem('sabatina-manual-end')"),saved['sabatina-manual-end']);
  assert.match(await run("document.querySelector('#update-message').textContent"),/GitHub/);
  offline = false;
  await click('update-open');
  await click('update-action');
  await wait(80);
  assert.equal(await run(pending),true);
  console.log('OK Adiamento, recuperação automática, modo offline e nova consulta');
  await close();
}
app.whenReady().then(test).then(()=>app.exit(0),error=>{console.error(error);app.exit(1)});
