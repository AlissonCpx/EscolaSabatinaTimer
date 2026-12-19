const { app, BrowserWindow, ipcMain, session } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sabatina-test-'));
app.setPath('userData', profile);
const errors = [];
let state, quiet, target, operator, label;
ipcMain.handle('quiet-shortcut', (_, key) => key !== 'Ctrl + J');
ipcMain.on('quiet-label', (_, rect) => {
  label = rect;
  if (quiet) target?.send('quiet-state', {...quiet,label});
});
ipcMain.on('quiet-state', (_, next) => {
  quiet = next;
  target?.send('quiet-state', {...next,label});
});
ipcMain.on('quiet-key', (_, key) => operator.send('quiet-key', key));
ipcMain.handle('get-displays', () => [
  { id: 1, label:'Monitor 1', resolution:'1920x1080', isPrimary:true },
  { id: 2, label:'Projetor', resolution:'1280x720', isPrimary:false }
]);
ipcMain.handle('open-display', () => true);
ipcMain.on('timer-command', (_, command) => {
  if (command.type === 'start') state = command;
  if (command.type === 'style' && state) state.appearance = command.appearance;
  if (command.type === 'reset') state = null;
});

async function page(file) {
  const win = new BrowserWindow({
    show: false, width: file === "control" ? 1120 : 1280, height: file === "control" ? 798 : 720, useContentSize: true,
    webPreferences: { offscreen: true, preload: path.resolve(__dirname, '../preload.js'), backgroundThrottling: false }
  });
  const web = win.webContents;
  web.on('console-message', (details) => {
    if (details.level === 'error' && !details.message.includes('ERR_BLOCKED_BY_CLIENT')) errors.push(details.message);
  });
  await win.loadFile(path.resolve(__dirname, '..', file + '.html'));
  const run = code => web.executeJavaScript(code);
  await run(`
    window.now = new Date(2026, 0, 1, 9).getTime();
    Date.now = () => window.now;
    window.click = selector => document.querySelector(selector).click();
    window.edit = (selector, value) => {
      const input = document.querySelector(selector);
      input.value = value;
      input.dispatchEvent(new Event('change'));
    }; void 0;
  `);
  return { run, web, win };
}

async function test() {
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['https://*/*'] }, (_, done) => done({ cancel: true }));
  const panel = await page('control');
  const { run } = panel;
  const display = await page('display');
  const failures = [];
  function check(label, actual, expected) {
    try { assert.deepEqual(actual, expected); console.log('OK', label); }
    catch (e) { failures.push(label + ' ' + e.message); }
  }
  const capture = async (page, name) => {
    if (!process.env.SCREENSHOTS) return;
    await new Promise(resolve => setTimeout(resolve, 800));
    fs.writeFileSync(path.join(process.env.SCREENSHOTS, name + '.png'), (await page.web.capturePage()).toPNG());
  };
  const overlay = await page('overlay');
  target = overlay.web;
  operator = panel.web;
  await run("estimate()");
  await capture(panel, 'home');
  await run("click('#custom-quiet');edit('#qe-corner','top-left');edit('#qe-size',145);edit('#qe-request','Vamos manter o silêncio, por favor?');edit('#qe-reply','Obrigado pela colaboração!')");
  await capture(panel,'custom16');
  check('Prévia não liga o aviso', quiet.mode, 'hidden');
  await run("click('#qe-cancel')");
  check('Boas-vindas sem relógio zerado',await display.run("[document.body.classList.contains('waiting'),digital.offsetWidth]"),[true,0]);
  await capture(display, 'welcome');
  panel.web.send('quiet-key','Ctrl + Y');
  check('Sem projeção e sem cronômetro', await run('[displayOpen,isRunning,document.querySelector("#toggle-quiet").getAttribute("aria-pressed")]'), [false,false,'true']);
  check('Monitor secundário escolhido',quiet.monitor,2);
  check('Janela independente visível',await overlay.run("document.querySelector('#notice').classList.contains('visible')"),true);
  await run("edit('#monitor-select','1')");
  check('Mover aviso para a tela principal',quiet.monitor,1);
  await run("click('#toggle-quiet');edit('#monitor-select','2');click('#btn-open-display')");
  await run("click('#btn-start'); now += 600000; updatePreview(); click('#btn-pause'); now += 120000");
  check('Etapa concluída travada', await run("document.querySelector('.phase-minutes-input').disabled"), true);
  await display.run('now += 720000');
  display.web.send('timer-command', state);
  check('Reabertura pausada', await display.run('[isPaused, phaseTimer.textContent]'), [true, '30:00']);
  await run("click('#btn-pause'); updatePreview()");
  check('Pausa preserva o saldo', await run('timeRemaining.textContent'), '45:00');
  await run("click('#btn-reset'); edit('#end-time-input', '09:15')");
  check('Mínimo por etapa', await run('phases.map(p => p.minutes)'), [1,1,1]);
  await run("click('#customize'); click('[data-bg=\"#faf5e9\"]'); edit('[name=mode]', 'ring'); document.querySelector('[name=mode]').dispatchEvent(new Event('input',{bubbles:true}))");
  await capture(panel, 'dialog');
  await run("click('#apply-style'); click('#btn-start'); click('#btn-pause')");
  display.web.send('timer-command', state);
  check('Visual salvo na sessão', await display.run('[document.body.dataset.mode,document.body.style.backgroundColor,isPaused]'), ['ring','rgb(250, 245, 233)',true]);
  check('Identificação da etapa', await display.run('stageIndex.textContent'), 'ETAPA 1 DE 3');
  await capture(display, 'ring');
  await capture(panel, 'panel');
  const reopened = await page('control');
  check('Preferências após reabrir', await reopened.run('[appearance.mode, appearance.background]'), ['ring', '#faf5e9']);
  await run("click('#customize'); click('#restore-style'); designer.close()");
  check('Cancelar mantém o visual', await run('appearance.mode'), 'ring');
  await run("click('#customize'); click('#restore-style'); click('#apply-style')");
  check('Restaurar o padrão', await run('appearance.mode'), 'analog');
  await run("click('#btn-reset'); click('#btn-reset-phases'); click('#btn-start'); now += 660000; updatePreview(); adjustEndTime(-5); adjustEndTime(10)");
  check('Ajustes sucessivos e etapa concluída', await run('[getTotalMinutes(), phases[0].minutes, timeRemaining.textContent]'), [60, 10, '49:00']);
  await run("click('#btn-pause'); now += 60000; adjustEndTime(5)");
  check('Ajuste pausado', await run('[statusText.textContent, timeRemaining.textContent]'), ['Pausado', '54:00']);
  display.web.send('timer-command', state);
  check('Painel e projeção sincronizados', await display.run('[phaseLabel.textContent,phases.map(p => p.minutes)]'), await run('[previewPhaseLabel.textContent,phases.map(p => p.minutes)]'));
  for (const mode of ['analog', 'digital', 'ring']) {
    display.web.send('timer-command', {type:'style', appearance: {mode, titleSize:140, clockSize:140, phaseSize:140, countdownSize:140}});
    check('Troca de visual em pausa ' + mode, await display.run('[document.body.dataset.mode,isPaused, digital.textContent]'), [mode,true,'54:00']);
    for (const [width, height] of [[800,600],[1280,720]]) {
      display.win.setContentSize(width, height);
      check(mode + ' sem corte ' + width, await display.run('document.body.scrollHeight <= innerHeight && document.body.scrollWidth <= innerWidth'), true);
    }
    await capture(display, mode + '-large');
  }
  await run(`window.press = (key,code,ctrlKey=false) => document.body.dispatchEvent(new KeyboardEvent('keydown',{key,code,ctrlKey,bubbles:true})); press('y','KeyY',true)`);
  display.web.send('timer-command', {type:'style',appearance:{mode:'ring',landscape:false,motion:false}});
  check('Opção de fundo liso',await display.run("document.querySelector('#landscape').offsetWidth"),0);
  check('Animações desligadas',await display.run("getComputedStyle(stage).animationName"),'none');
  display.web.send('timer-command', {type:'style', appearance:{mode:'ring',titleSize:140,clockSize:140,phaseSize:140,countdownSize:140}});
  check('Atalho padrão', quiet.mode, 'active');
  const brightBars = "Array.from(document.querySelectorAll('.wave i')).filter(bar=>Number(bar.style.opacity)>.6).length";
  check('Barras no painel', await run(brightBars), 32);
  check('Barras na projeção', await overlay.run(brightBars), 32);
  await capture(panel, 'operator');
  await capture(overlay, 'notice');
  check('Cancelar descarta o tamanho', quiet.settings.size, 100);
  await run("click('#custom-quiet');edit('#qe-size',150);edit('#qe-request','<b>Silêncio</b>');edit('#qe-reply','Muito obrigado!');click('#qe-thanks')");
  await new Promise(resolve => setTimeout(resolve, 100));
  check('Prévia de agradecimento', await run("document.querySelector('#qe-preview').contentDocument.querySelector('.thanks .reply')?.textContent"), 'Muito obrigado!');
  check('Edição isolada do aviso ativo', [quiet.mode,quiet.settings.size], ['active',100]);
  await run("click('#qe-models [data-model=ja]');edit('#qe-request','Vamos manter o silêncio');click('#qe-models [data-model=classic]')");
  for (const corner of ['top-left','top-right','bottom-left','bottom-right']) {
    await run("edit('#qe-corner','" + corner + "');click('#quiet-editor .save')");
    check('Canto e escala ' + corner, await overlay.run(`(() => {
      const n = document.querySelector('#notice');
      const r = n.getBoundingClientRect();
      return [r.top < innerHeight / 2, r.left < innerWidth / 2, Math.abs(r.width / n.offsetWidth - 1.5) < .01,
        n.querySelector('.request').textContent, n.querySelector('.reply').textContent];
    })()`), [corner.startsWith('top'),corner.endsWith('left'),true,'<b>Silêncio</b>','Muito obrigado!']);
    await run("click('#custom-quiet')");
  }
  await run("edit('#qe-size',160);edit('#qe-request','W'.repeat(80));click('#quiet-editor .save')");
  check('Texto longo cabe na tela', await overlay.run("Array.from(document.querySelectorAll('#notice, .request')).every(n=>{const r=n.getBoundingClientRect();return r.top>=0 && r.left>=0 && r.bottom<=innerHeight && r.right<=innerWidth})"),true);
  await run("click('#custom-quiet');click('#qe-reset');click('#quiet-editor .save')");
  check('Restaurar o modelo ativo', [quiet.settings.corner,quiet.settings.size], ['auto',100]);
  await run("press('ArrowRight','ArrowRight',true)");
  check('Troca para Sereno',quiet.model,'serene');
  check('Modelo na janela de aviso',await overlay.run("document.querySelector('#notice').dataset.model"),'serene');
  await capture(overlay,'serene');
  await run("press('ArrowRight','ArrowRight',true)");
  check('Troca para Pulso JA',quiet.model,'ja');
  check('Texto personalizado no JA',await overlay.run("document.querySelector('.request').textContent"),'Vamos manter o silêncio');
  check('Logo JA carregado',await overlay.run("document.querySelector('.ja-logo').naturalWidth > 0"),true);
  await capture(overlay,'ja');
  await capture(panel,'ja-panel');
  await run("press('ArrowDown','ArrowDown',true)");
  check('Reduzir por Ctrl + seta',quiet.level,7);
  await run("press('ArrowUp','ArrowUp',true)");
  check('Subir por Ctrl + seta',quiet.level,8);
  await run("click('#auto-quiet');click('#louder');click('#quieter')");
  check('Ajuste manual interrompe a redução',await run("document.querySelector('#auto-quiet').textContent"),'Reduzir aos poucos');
  await run("press('ArrowRight','ArrowRight',true)");
  check('Volta para Clássico',quiet.model,'classic');
  overlay.win.setContentSize(800,600);
  display.win.setContentSize(800,600);
  await display.run("phaseLabel.textContent='Momento de confraternização e oração'");
  await display.run("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))");
  check('Aviso não cobre etapa longa',await overlay.run(`(() => {
    const a = document.querySelector('#notice').getBoundingClientRect();
    const b = ${JSON.stringify(label)};
    return a.bottom <= b.top || a.top >= b.bottom || a.left >= b.right;
  })()`),true);
  display.win.setContentSize(1280,720);
  overlay.win.setContentSize(1280,720);
  await display.run("updatePhaseLabel()");
  for (const [w,h] of [[940,650],[800,600],[580,850]]) {
    panel.win.setContentSize(w,h);
    await capture(panel, 'control-'+w);
    check('Painel sem rolagem lateral ' + w, await run('document.documentElement.scrollWidth <= innerWidth'), true);
  }
  panel.win.setContentSize(1120,798);
  await run("press('-','Minus'); press('-','NumpadSubtract'); press('+','NumpadAdd')");
  check('Ajustes por teclado', quiet.level, 7);
  await run("click('#quieter');click('#louder');click('#quieter')");
  check('Ajustes por botão', quiet.level, 6);
  const settle = () => run("new Promise(resolve=>setTimeout(()=>resolve(true),60))");
  await run("click('#shortcut');press('j','KeyJ',true);click('#keys [value=save]')");
  await settle();
  check('Recusa atalho ocupado',await run("document.querySelector('#keys').open"),true);
  await run("press('k','KeyK',true);click('#keys [value=save]')");
  await settle();
  await run("press('y','KeyY',true)");
  check('Atalho antigo inativo',quiet.mode,'active');
  await run("press('k','KeyK',true)");
  check('Atalho encerra agradecendo', [quiet.mode,quiet.level], ['thanks',3]);
  await run("press('k','KeyK',true)");
  check('Repetir não corta o agradecimento',quiet.mode,'thanks');
  // Exercise both accessibility modes independently of the Windows runner's settings.
  const media = overlay.web.debugger;
  media.attach();
  async function setMotion(value) {
    await media.sendCommand('Emulation.setEmulatedMedia', {
      features: [{name:'prefers-reduced-motion', value}]
    });
    await overlay.run('new Promise(resolve => requestAnimationFrame(() => resolve(true)))');
    check('Preferência de movimento ' + value,
      await overlay.run("matchMedia('(prefers-reduced-motion: reduce)').matches"), value === 'reduce');
  }
  await setMotion('no-preference');
  await run("click('#toggle-quiet');press('k','KeyK',true);for(let i=0;i<4;i++)press('-','Minus')");
  check('Ainda ativo no nível 4', [quiet.mode,quiet.level], ['active',4]);
  await run("press('-','Minus')");
  check('Agradecimento no nível tranquilo', [quiet.mode,quiet.level], ['thanks',3]);
  check('Sem corte imediato das barras',await overlay.run(brightBars+' > 12'),true);
  const box = "document.getElementById('notice').offsetHeight";
  const before = await overlay.run(box);
  const deadline = Date.now() + 4500;
  while (await overlay.run(brightBars) !== 12 && Date.now() < deadline) await settle();
  check('Barras ainda visíveis no agradecimento',await overlay.run(brightBars),12);
  check('Altura estável no agradecimento',await overlay.run(box),before);
  await capture(overlay, 'thanks');
  check('Relógio preservado',await run('[isPaused,timeRemaining.textContent]'),[true,'54:00']);
  await setMotion('reduce');
  await run("click('#toggle-quiet');click('#toggle-quiet');click('#finish-quiet')");
  check('Agradecimento por botão',quiet.mode,'thanks');
  check('Movimento reduzido aplica o nível final imediatamente',await overlay.run(brightBars),12);
  media.detach();
  await run("click('#toggle-quiet')");
  check('Ocultar interrompe agradecimento',quiet.mode,'hidden');
  await run("click('#btn-pause'); now = endTimestamp; updatePreview()");
  check('Fim libera novo início', await run('[statusText.textContent, btnStart.disabled]'), ['Concluído', false]);
  await run("click('#btn-start'); updatePreview()");
  check('Reinício após concluir', await run('[currentPhaseIndex,timeRemaining.textContent]'), [0,'65:00']);
  await run("click('#btn-reset'); edit('.phase-name-input', 'Nome com '+String.fromCharCode(34)+'aspas'); renderPhases()");
  check('Nome preservado', await run("document.querySelector('.phase-name-input').value"), 'Nome com "aspas');
  await run("edit('#end-time-input', '11:00'); now += 15000; click('#btn-start')");
  check('Hora final escolhida antes de iniciar', await run('endTimestamp === new Date(now).setHours(11,0,0,0)'), true);
  await run("click('#btn-pause'); now += 120000; edit('#end-time-input','11:05'); click('#btn-pause')");
  check('Alterar a hora durante a pausa', await run('endTimestamp === new Date(now).setHours(11,5,0,0)'), true);
  await run("localStorage.setItem('sabatina-appearance','{');localStorage.setItem('sabatina-phases','[null]');localStorage.setItem('sabatina-options','null')");
  await run("click('#models [data-model=ja]')");
  const recovered = await page('control');
  await recovered.run("click('#custom-quiet')");
  check('Texto JA preservado após restaurar Clássico e reabrir',await recovered.run("document.querySelector('#qe-request').value"),'Vamos manter o silêncio');
  check('Modelo salvo',await recovered.run("document.querySelector('#models [aria-pressed=true]').dataset.model"),'ja');
  check('Atalho salvo após reabertura', await recovered.run("document.querySelector('#shortcut span').textContent"), 'Ctrl + K');
  check('Recuperação de dados inválidos', await recovered.run('[appearance.mode, phases.length, options.showPhaseTimer]'), ['analog',3,true]);
  await display.run("isPaused = false; pausedAt = null; now = endTimestamp; updateDisplay()");
  check('Conclusão sem relógio zerado',await display.run("[phaseLabel.textContent, digital.offsetWidth, phaseTimer.offsetWidth]"),['Concluído',0,0]);
  display.web.send('timer-command',{type:'reset'});
  check('Volta à tela de espera',await display.run('waitingLabel.offsetWidth > 0'),true);
  check('Erros de renderização', errors, []);
  assert.equal(failures.length, 0, failures.join('\n'));
}

app.whenReady().then(test).then(() => app.exit(0), error => {
  console.error(error);
  app.exit(1);
});
