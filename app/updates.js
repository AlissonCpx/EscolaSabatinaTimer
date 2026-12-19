'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const repo = 'AlissonCpx/EscolaSabatinaTimer';
const api = 'https://api.github.com/repos/' + repo + '/releases/latest';
const versionPattern = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

function releaseInfo(data, current, portable) {
  const version = data.tag_name?.slice(1);
  if (data.draft || data.prerelease || !data.tag_name?.startsWith('v') ||
      !versionPattern.test(version) || !versionPattern.test(current)) throw Error('Invalid version');
  const number = v => v.split('.').reduce((sum, n) => sum * 1000000n + BigInt(n), 0n);
  if (number(version) <= number(current)) return null;
  const base = 'https://github.com/' + repo + '/releases/download/v' + version + '/';
  const name = 'EscolaSabatinaTimer-' + (portable ? 'Portatil' : 'Instalador') + '-' + version + '.exe';
  const asset = data.assets.find(a => a.name === name && a.state === 'uploaded');
  if (!asset || asset.browser_download_url !== base + name || !/^sha256:[a-f0-9]{64}$/.test(asset.digest) ||
      (!portable && !data.assets.some(a => a.name === 'latest.yml' && a.state === 'uploaded'))) {
    throw Error('Incomplete release');
  }
  const notes = (data.body || '').split(/\r?\n/).filter(line => /^[-*] /.test(line))
    .slice(0, 5).map(line => line.slice(2, 200).replace(/\*\*/g, ''));
  return { version, notes, base, name, digest: asset.digest };
}

async function verify(file, expected) {
  const hash = crypto.createHash('sha256');
  await pipeline(fs.createReadStream(file), hash);
  if ('sha256:' + hash.digest('hex') !== expected) throw Error('Invalid download');
}

function preferences(entries) {
  return Object.fromEntries(Object.entries(entries).filter(([k, v]) =>
    /^sabatina-[a-z-]+$/.test(k) && typeof v === 'string'));
}

function backup(dir, version, entries) {
  const settings = preferences(entries);
  if (!Object.keys(settings).length) throw Error('Empty settings');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'preferencias-' + version + '.json');
  const text = JSON.stringify({ version, settings }, null, 2);
  fs.writeFileSync(file + '.tmp', text, { flush: true });
  if (fs.readFileSync(file + '.tmp', 'utf8') !== text) throw Error('Backup failed');
  fs.renameSync(file + '.tmp', file);
}

function recovery(dir) {
  try {
    const files = fs.readdirSync(dir).filter(f => /^preferencias-\d+\.\d+\.\d+\.json$/.test(f))
      .map(f => path.join(dir, f)).sort((a,b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    for (const file of files) {
      try {
        const settings = preferences(JSON.parse(fs.readFileSync(file, 'utf8')).settings);
        if (Object.keys(settings).length) return settings;
      } catch { /* Try the previous version. */ }
    }
  } catch { /* No backup on first launch. */ }
  return {};
}

function createUpdates({ current, portable, dir, fetchRelease, makeUpdater, open, busy, notify }) {
  let release, updater, file, locked = false;
  let state = { current, portable, phase: 'idle' };
  function emit(phase, extra = {}) {
    state = { current, portable, phase, version: release?.version, notes: release?.notes, ...extra };
    notify(state);
    return state;
  }

  async function action(command, entries) {
    if (locked || state.phase === 'installing') return state;
    locked = true;
    try {
      if (command === 'check' && state.phase !== 'ready') {
        release = null;
        emit('checking');
        release = releaseInfo(await fetchRelease(), current, portable);
        return emit(release ? 'available' : 'current');
      }
      if (!release || busy()) return state;
      if (command === 'download' && state.phase === 'available') {
        if (portable) {
          backup(dir, current, entries);
          await open(release.base + release.name);
          return emit('available', { opened: true });
        }
        emit('downloading', { percent: 0 });
        updater = makeUpdater(release.base);
        updater.autoDownload = false;
        updater.autoInstallOnAppQuit = false;
        updater.disableWebInstaller = true;
        updater.disableDifferentialDownload = true;
        updater.on('error', () => {
          if (state.phase === 'installing') emit('failed');
        });
        updater.on('download-progress', event => emit('downloading', { percent: Math.round(event.percent) }));
        const result = await updater.checkForUpdates();
        const info = result?.updateInfo;
        if (!result?.isUpdateAvailable || info.version !== release.version || info.files?.length !== 1 ||
            info.files[0].url !== release.name || !info.files[0].sha512 || info.packages) throw Error('Invalid manifest');
        [file] = await updater.downloadUpdate();
        await verify(file, release.digest);
        return emit('ready');
      }
      if (command === 'install' && !portable && state.phase === 'ready') {
        await verify(file, release.digest);
        if (busy()) return state;
        backup(dir, current, entries);
        emit('installing');
        updater.quitAndInstall(true, true);
      }
      return state;
    } catch {
      return emit(command === 'check' ? 'offline' : 'failed');
    } finally {
      locked = false;
    }
  }
  return action;
}

function registerUpdates({ app, ipcMain, net, shell }, panel, busy) {
  const dir = path.join(app.getPath('userData'), 'backups');
  const allowed = e => e.sender === panel()?.webContents && e.senderFrame === e.sender.mainFrame;
  const action = createUpdates({
    current: app.getVersion(), portable: Boolean(process.env.PORTABLE_EXECUTABLE_FILE), dir, busy,
    fetchRelease: async () => {
      const response = await net.fetch(api, { signal: AbortSignal.timeout(12000), cache: 'no-store',
        credentials: 'omit', redirect: 'error' });
      if (!response.ok) throw Error('Release unavailable');
      return response.json();
    },
    makeUpdater: url => new (require('electron-updater').NsisUpdater)({ provider: 'generic', url }),
    open: url => shell.openExternal(url),
    notify: state => panel()?.webContents.send('updates-state', state)
  });
  ipcMain.on('updates-recovery', event => {
    event.returnValue = allowed(event) ? recovery(dir) : {};
  });
  ipcMain.handle('updates-action', (event, command, entries) => {
    if (!allowed(event)) return;
    return action(command, entries);
  });
}

module.exports = { registerUpdates, createUpdates, releaseInfo, backup, recovery };
