'use strict';

(() => {
  const api = window.electronAPI;
  if (!api.updatesEnabled) return;
  const get = id => document.getElementById('update-' + id);
  const dialog = document.getElementById('updates');
  const button = get('open');
  const action = get('action');
  const live = () => isRunning || displayOpen ||
    document.getElementById('toggle-quiet').getAttribute('aria-pressed') === 'true';
  let state = { phase: 'idle' };
  let deferred = false;

  function paint(next = state) {
    state = next;
    const { phase, current, version, portable, percent, opened } = state;
    const waiting = phase === 'available' || phase === 'ready';
    const blocked = live();
    const highlight = !blocked && waiting && !deferred;
    button.classList.toggle('pending', highlight);
    button.querySelector('span').textContent = highlight ? 'Nova versão' : 'Atualizações';
    button.title = highlight ? 'Versão ' + version + ' disponível' : 'Configurações e atualizações';
    button.setAttribute('aria-label', button.title);
    get('version').textContent = current ? 'Versão ' + current + (portable ? ' · Portátil' : ' · Instalada') : '';
    const messages = {
      idle: 'Consulte a versão mais recente.',
      checking: 'Verificando atualizações…',
      offline: 'Não foi possível consultar o GitHub.',
      current: 'Você está usando a versão mais recente.',
      available: 'Versão ' + version + ' disponível',
      downloading: 'Baixando a versão ' + version + ' · ' + percent + '%',
      ready: 'Versão ' + version + ' pronta para instalar',
      installing: 'Reiniciando para instalar…',
      failed: 'Não foi possível concluir a atualização.'
    };
    get('message').textContent = messages[phase];
    get('progress').hidden = phase !== 'downloading';
    get('progress').value = percent || 0;
    get('notes').replaceChildren(...(waiting ? state.notes : []).map(note => {
      const line = document.createElement('li');
      line.textContent = note;
      return line;
    }));
    let info = 'Você pode continuar usando o aplicativo normalmente.';
    if (phase === 'available') info = portable
      ? 'O download abre no navegador. Feche o aplicativo antes de substituir o arquivo portátil. Suas preferências ficam neste computador.'
      : 'O download só começa quando você quiser. Depois, você escolhe quando instalar.';
    if (opened) info = 'Backup salvo. Quando o download terminar, feche o aplicativo e substitua o arquivo portátil.';
    if (phase === 'downloading') info = 'Pode fechar esta janela. A instalação precisa da sua confirmação.';
    if (phase === 'ready') info = 'Vamos salvar uma cópia das preferências, fechar o aplicativo e reabri-lo após instalar.';
    if (phase === 'failed') info = 'Confira a conexão e o espaço em disco. Tente novamente quando puder.';
    if (waiting && blocked) info = 'Para atualizar, encerre a projeção, o cronômetro e o pedido de silêncio.';
    get('info').textContent = info;
    get('later').textContent = waiting ? 'Me lembre depois' : 'Fechar';
    action.hidden = ['checking','downloading','installing'].includes(phase);
    action.disabled = waiting && blocked;
    action.textContent = phase === 'ready' ? 'Instalar e reiniciar' : phase === 'available'
      ? (portable ? 'Baixar portátil' : 'Baixar atualização') : 'Verificar atualizações';
  }

  async function request(command) {
    action.disabled = true;
    try { paint(await api.updateAction(command)); }
    catch { paint({ ...state, phase: 'failed' }); }
  }
  api.onUpdate(paint);
  button.hidden = false;
  button.onclick = () => { paint(); dialog.showModal(); };
  get('later').onclick = () => { deferred = true; dialog.close(); paint(); };
  get('close').onclick = () => dialog.close();
  action.onclick = () => {
    deferred = false;
    request(state.phase === 'ready' ? 'install' : state.phase === 'available' ? 'download' : 'check');
  };
  const observer = new MutationObserver(() => paint());
  observer.observe(document.getElementById('toggle-quiet'), { attributes: true, attributeFilter: ['aria-pressed'] });
  observer.observe(btnStart, { attributes: true, attributeFilter: ['disabled'] });
  window.addEventListener('projectionchange', () => paint());
  request('check');
})();
