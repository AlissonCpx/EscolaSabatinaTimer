# Escola Sabatina Timer — guia técnico

## Responsabilidades

| Arquivo em app/ | Responsabilidade |
| --- | --- |
| main.js | Monitores, janelas e último estado recebido do painel |
| preload.js | Ponte IPC via contextBridge, com isolamento de contexto |
| timer.js | Cálculos puros compartilhados pelo Node e pelos dois renderizadores |
| control.html e control.js | Edição das etapas, atalhos, relógio do operador e persistência |
| designer.js e designer.css | Formulário de aparência e prévia isolada |
| appearance.js e projection.css | Validação das preferências, contraste e layout responsivo |
| display.html e display.js | Projeção, arcos SVG, contagem e acorde final via Web Audio |
| landscape.js | Desenho do céu e das montanhas no canvas, atualizado em mudanças de tamanho ou tema |
| fonts.css | Fontes locais fornecidas pelo Fontsource |

Ao criar um arquivo de execução, confira a lista build.files em package.json. Os testes ficam fora do pacote.

## Relógio

O painel define os instantes de início, fim e pausa em milissegundos. A projeção recebe esses valores, sem calcular uma segunda duração de pausa. Ao retomar, início e fim avançam pelo mesmo intervalo. A interpolação cúbica de dez segundos afeta apenas a posição do ponteiro. O tempo restante arredonda para cima, inclusive no último segundo.

Timer.position considera o intervalo de cada etapa fechado no início e aberto no fim. A última recebe a fração de minuto restante quando o operador escolhe uma hora exata. Timer.redistribute distribui minutos inteiros pelo método dos maiores restos, com mínimo de um minuto e proteção do trecho já transcorrido da etapa atual. A função só altera os objetos após validar o orçamento. Etapas desativadas ficam fora da lista enviada ao cálculo.

O painel bloqueia a edição de etapas concluídas e impede a remoção ou troca de posição da atual. As próximas podem ser reorganizadas. Uma alteração de nome ou cor atualiza as duas telas.

## Comunicação

O canal timer-command transporta três tipos de mensagem.

- start contém o estado completo, inclusive fases, opções, pausa, transição, aparência e motivo da atualização. Reiniciar a animação cancela o quadro pendente.
- style altera somente a aparência. O processo principal preserva os dados da sessão para uma reabertura.
- reset limpa a sessão e preserva a aparência.

Ao carregar o display, did-finish-load envia o último estado disponível. A projeção evita repetir o som ao abrir uma sessão já encerrada. A prévia é uma instância de display.html em iframe que recebe uma amostra pausada do formulário por postMessage e nunca toca o som.

## Pedido de silêncio

O processo principal cria uma BrowserWindow transparente independente em overlay.js. A janela usa showInactive, setIgnoreMouseEvents e nível screen-saver para apresentar overlay.html no monitor escolhido sem receber o foco. O painel envia modo, nível, validade do agradecimento e monitor por quiet-state. O display do timer envia a posição da etapa por quiet-label para evitar sobreposição.

quiet-settings.js normaliza os campos corner, size, request e reply por modelo em sabatina-quiet-appearance no localStorage. O editor trabalha em uma cópia e envia a prévia para um iframe local de overlay.html por postMessage. Somente Aplicar persiste a cópia e sincroniza o modelo ativo por quiet-state, preservando nível e validade. A janela usa textContent nas duas frases e reserva a altura da maior durante a transição. A posição automática leva em conta a escala. Cantos fixos têm prioridade sobre a prevenção de sobreposição.

O processo principal registra o atalho global com globalShortcut, envia os comandos ao painel via quiet-key e libera os atalhos de nível ao iniciar o agradecimento ou ocultar o aviso. A troca do atalho só desativa o anterior após registrar a nova combinação. A chave sabatina-quiet-key guarda a preferência.

No Windows, npm run test:overlay verifica a janela nativa e o registro de atalhos. O teste mostra o aviso brevemente no monitor principal e requer que as teclas estejam livres.

meter.js simula quatro grupos de vozes com pausas e variações de intensidade. As três visualizações usam o mesmo sinal dependente do tempo. A função smoothLevel aplica dois filtros em cascata com constante de tempo de 320 ms. O valor exibido e sua velocidade permanecem contínuos quando o operador muda o alvo. No Clássico, a amostra de cada barra acompanha o tempo, independentemente do nível. O modelo JA usa uma onda azul com altura contínua e o arquivo oficial logo-ja.png. quiet.js controla o nível manual e a redução opcional a cada três segundos. A preferência sabatina-quiet-model persiste a escolha entre classic, serene e ja. A animação respeita a preferência de movimento reduzido. Ao reduzir até 3 ou ao repetir o atalho, o painel inicia cinco segundos de agradecimento com as barras em nível baixo. Ocultar pelo painel continua disponível para interrupção imediata. O indicador não lê áudio. ResizeObserver verifica se a etapa ocupa o canto inferior e pode transferir o aviso para cima.

## Persistência

As chaves sabatina-phases, sabatina-options, sabatina-end-time, sabatina-selected-monitor e sabatina-appearance usam localStorage. O leitor de etapas aceita o campo legado weight. Preferências inválidas voltam aos padrões. A sessão em andamento permanece em memória até fechar o aplicativo.

## Verificação

- npm test executa os testes de cálculo, incluindo combinações de durações, limites de etapa e arredondamento.
- npm run test:electron carrega as páginas e o preload em janelas fora da tela, usa um perfil temporário, simula os monitores e o encaminhamento IPC e controla o relógio. Verifica o DOM, as preferências e os modos de exibição em 800×600 e 1280×720.
- Para validar em equipamento real, use um segundo monitor em modo estendido. Confira foco, tela cheia, saída por Esc e reabertura em pausa. Ative o som, deixe a sessão terminar e reabra a projeção para conferir que o acorde toca uma única vez. Verifique também a escala de tela do Windows e a legibilidade à distância.

Após o build, execute npx electron test/minimized.js dentro de app/ para testar o pacote com o painel minimizado e sem projeção. O teste chama os callbacks registrados no Windows sem enviar teclas a outros programas.


## Atualizações para Windows

A consulta inicial usa a última versão estável do GitHub e espera tags no formato vX.Y.Z. A primeira instalação da 1.7.0 é manual. A partir dela, publique os dois executáveis e o latest.yml da mesma compilação, com a versão em todos os nomes de executáveis. Inclua o .blockmap do instalador. Use itens iniciados com hífen nas notas para exibir até cinco novidades. Verifique os arquivos no rascunho antes de publicar.

O processo principal restringe as operações ao painel. O fluxo instalado usa electron-updater com a URL da tag, manifesto NSIS e download integral. Confere o SHA-256 do ativo informado pelo GitHub após o download e antes da instalação. A validação depende da integridade da conta e da publicação no GitHub. Os arquivos ainda não possuem assinatura Authenticode. O portátil usa o navegador para baixar o executável.

Os backups ficam em backups/preferencias-X.Y.Z.json dentro de app.getPath('userData'). A cópia mais recente válida só é restaurada se o perfil não contiver nenhuma chave sabatina-. O campo sabatina-manual-end preserva um horário escolhido na 1.7.0 enquanto for futuro e no mesmo dia. A estimativa de término da 1.6.0 é calculada novamente ao abrir.

- npm run test:updates exercita a migração em perfil temporário. Defina PREVIOUS_APP e UPDATE_APP com os caminhos dos dois pacotes app.asar para testar versões diferentes.
- Depois de npm run build:all, execute npx electron test/update-download.js em app para validar o instalador local com o atualizador empacotado. O teste intercepta a execução do instalador. Acrescente --published para verificar a publicação mais recente no GitHub.
- No Windows, depois de gerar os pacotes, execute node test/windows-icon.js para verificar o ícone no executável interno. O teste também aceita caminhos dos executáveis extraídos dos pacotes. Mantenha a edição de recursos do electron-builder habilitada mesmo sem certificado. Desativar signAndEditExecutable mantém o ícone e os metadados do Electron.
