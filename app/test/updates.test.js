'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { mkdtempSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createUpdates, releaseInfo, recovery } = require('../updates');
const dir = () => mkdtempSync(path.join(require('node:os').tmpdir(),'timer-'));
const current = '1.7.0', version = '1.10.0';
const digest = 'sha256:' + createHash('sha256').update('fixture').digest('hex');
const base = 'https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/download/v1.10.0/';
const installer = 'EscolaSabatinaTimer-Instalador-1.10.0.exe';
const portable = 'EscolaSabatinaTimer-Portatil-1.10.0.exe';
const release = () => ({tag_name:'v'+version, body:'- Novo relógio', assets:
  [installer, portable,'latest.yml'].map(name=>({name,browser_download_url:base+name,state:'uploaded',digest}))});
const settings = {'sabatina-quiet-key':'Ctrl + K','sabatina-future':'Novo'};
function fixture(options={}) {
  const folder = dir();
  const file = path.join(folder,'test.bin');
  writeFileSync(file, 'fixture');
  const history = [];
  const updater = Object.assign(new EventEmitter(), {
    checkForUpdates:async()=>({isUpdateAvailable:true,updateInfo:{version,files:[{url:installer,sha512:'test'}]}}),
    downloadUpdate:async()=>[file],quitAndInstall:()=>history.push('quit')
  });
  const action = createUpdates({current,portable:false,dir:folder,fetchRelease:async()=>release(),
    busy:()=>false,notify:s=>history.push(s.phase),makeUpdater:()=>updater,...options});
  return {dir:folder,file,action,history,updater};
}
test('Compara versões numericamente e recusa canais não oficiais',()=>{
  assert.equal(releaseInfo(release(),current,false).version, version);
  assert.equal(releaseInfo(release(),version,false),null);
  assert.equal(releaseInfo(release(),'2.0.0',true),null);
  for(const change of [{prerelease:true},{draft:true},{tag_name:'v1.7.1-rc'},{assets:[]}])
    assert.throws(()=>releaseInfo({...release(),...change},current,false));
  const other = release();
  other.assets[0].browser_download_url='https://example.org';
  assert.throws(()=>releaseInfo(other,current,false));
});
test('Portátil salva preferências e abre apenas o link oficial após consentimento',async()=>{
  let link;
  const f=fixture({portable:true,open:url=>{link=url}});
  await f.action('check');
  assert.equal(link,undefined);
  await f.action('download',{...settings,other:'ignore'});
  assert.equal(link,base+portable);
  assert.deepEqual(recovery(f.dir),settings);
  await f.action('install',settings);
  assert.ok(!f.history.includes('quit'));
});
test('Exige duas autorizações independentes, bloqueia a instalação em uso e salva a última edição',async()=>{
  let busy=false;
  const f=fixture({busy:()=>busy});
  assert.equal((await f.action('check')).phase,'available');
  assert.equal((await f.action('install',settings)).phase,'available');
  busy=true;
  assert.equal((await f.action('download')).phase,'available');
  busy=false;
  assert.equal((await f.action('download')).phase,'ready');
  assert.equal(f.updater.autoInstallOnAppQuit,false);
  assert.equal(f.updater.autoDownload,false);
  busy=true;
  await f.action('install',settings);
  assert.ok(!f.history.includes('quit'));
  busy=false;
  await f.action('install',settings);
  assert.deepEqual(recovery(f.dir),settings);
  assert.equal(f.history.at(-1),'quit');
});
test('Falha de backup ou instalador alterado impede reinício',async()=>{
  for(const corrupt of [true,false]){
    const f=fixture();
    await f.action('check');
    await f.action('download');
    if(corrupt) writeFileSync(f.file,'bad');
    assert.equal((await f.action('install',corrupt?settings:{})).phase,'failed');
    assert.ok(!f.history.includes('quit'));
  }
});
test('Falha de conexão, manifesto divergente e arquivo incompleto não iniciam instalação',async()=>{
  const offline=fixture({fetchRelease:async()=>{throw Error('offline')}});
  assert.equal((await offline.action('check')).phase,'offline');
  for(const bad of ['manifest','file']){
    const f=fixture();
    await f.action('check');
    if(bad==='manifest') f.updater.checkForUpdates=async()=>({isUpdateAvailable:false});
    else writeFileSync(f.file,'incomplete');
    assert.equal((await f.action('download')).phase,'failed');
    assert.ok(!f.history.includes('quit'));
  }
});
