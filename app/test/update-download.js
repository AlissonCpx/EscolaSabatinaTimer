'use strict';
// Use the packaged NSIS updater and artifacts. Never launch an installer in tests.
const { app, net } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sabatina-download-'));
app.setPath('userData',dir);
const root = path.resolve('dist/win-unpacked/resources/app.asar');
const previous = process.env.PREVIOUS_APP && path.resolve(process.env.PREVIOUS_APP);
const {createUpdates, recovery} = require(path.join(previous || root,'updates.js'));
const {NsisUpdater} = require(path.join(previous || root,'node_modules/electron-updater'));
const {version} = require(path.join(root,'package.json'));
const name = 'EscolaSabatinaTimer-Instalador-'+version+'.exe';
const url = 'https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/download/v'+version+'/';
const server = http.createServer((request,response)=>{
  const file = request.url.slice(1).split('?')[0];
  if (![name,'latest.yml'].includes(file)) return response.writeHead(404).end();
  const source = path.resolve('dist',file);
  response.setHeader('Content-Length',fs.statSync(source).size);
  fs.createReadStream(source).pipe(response);
});
async function test(){
  const published = process.argv.includes('--published');
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const local = 'http://127.0.0.1:'+server.address().port+'/';
  const assets = [name,'latest.yml'].map(file=>({name:file,state:'uploaded',browser_download_url:url+file,
    digest:'sha256:'+crypto.createHash('sha256').update(fs.readFileSync(path.resolve('dist',file))).digest('hex')}));
  const config = path.join(dir,'update.yml');
  fs.writeFileSync(config,'updaterCacheDirName: test-'+path.basename(dir));
  const current = previous ? require(path.join(previous,'package.json')).version : '1.7.0';
  console.log('Atualização', current, '→', version);
  app.getVersion = () => current;
  let args;
  const action = createUpdates({current,portable:false,dir,busy:()=>false,
    fetchRelease:async()=> published ?
      (await net.fetch('https://api.github.com/repos/AlissonCpx/EscolaSabatinaTimer/releases/latest')).json()
      : {tag_name:'v'+version,assets},
    makeUpdater:base=>{
      assert.equal(base,url);
      const updater = new NsisUpdater();
      updater.forceDevUpdateConfig=true;
      updater.updateConfigPath=config;
      updater.setFeedURL({provider:'generic',url:published?base:local});
      Object.defineProperty(updater.app,'baseCachePath',{value:dir});
      updater.spawnLog=async (file,flags)=>{args={file,flags}};
      updater.app.quit=()=>{};
      return updater;
    },notify:state=>{if(state.phase!=='downloading')console.log(state.phase)}});
  assert.equal((await action('check')).phase,'available');
  assert.equal((await action('download')).phase,'ready');
  assert.equal(args,undefined);
  const settings={'sabatina-options':'{"playSoundOnEnd":true}'};
  assert.equal((await action('install',settings)).phase,'installing');
  assert.deepEqual(recovery(dir),settings);
  assert.ok(args.file.endsWith(name));
  assert.deepEqual(args.flags,['--updated','/S','--force-run']);
  console.log('OK Download e integridade, backup e comando de instalação interceptado');
  server.close();
}
app.whenReady().then(test).then(()=>app.exit(0),e=>{console.error(e);app.exit(1)});
