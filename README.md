<div align="center">

# Escola Sabatina Timer

**Organize o tempo no computador e mostre no telão quanto falta para cada etapa da Escola Sabatina.**

Windows 64 bits &nbsp; · &nbsp; Funciona offline &nbsp; · &nbsp; Versão 1.7.2

**[⬇ Baixar instalador](https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/download/v1.7.2/EscolaSabatinaTimer-Instalador-1.7.2.exe)** &nbsp; · &nbsp; **[⬇ Baixar versão portátil](https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/download/v1.7.2/EscolaSabatinaTimer-Portatil-1.7.2.exe)**

[Atualizações](#atualizações) · [Primeiros passos](#primeiros-passos) · [Projeção](#projeção) · [Pedido de silêncio](#pedido-de-silêncio) · [Atalhos](#atalhos) · [Dúvidas](#dúvidas)

<img src="docs/imagens/painel.png" alt="Painel do operador com a programação de 55 minutos, seleção do projetor, controles de tempo e pedido de silêncio" width="880">

</div>

## Qual arquivo baixar?

Escolha **apenas uma** das opções. Depois de baixar, abra a pasta **Downloads** do Windows e dê dois cliques no arquivo.

| Onde vai usar? | Download | Como abrir |
| --- | --- | --- |
| No computador da igreja | **[Instalador](https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/download/v1.7.2/EscolaSabatinaTimer-Instalador-1.7.2.exe)** · recomendado | Siga as instruções de instalação. Depois, procure **Escola Sabatina Timer** no menu Iniciar. |
| Em computadores diferentes ou pelo pendrive | **[Portátil](https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/download/v1.7.2/EscolaSabatinaTimer-Portatil-1.7.2.exe)** | Abra o arquivo diretamente, sem instalar. As preferências ficam no computador usado. |

Os dois arquivos têm os mesmos recursos. O Windows pode exibir um aviso de editor desconhecido porque os executáveis ainda não têm assinatura digital. Use os links acima ou a [página oficial da versão 1.7.2](https://github.com/AlissonCpx/EscolaSabatinaTimer/releases/tag/v1.7.2). Os arquivos *Source code* são para quem deseja trabalhar no código.

## Atualizações

**Está na 1.6.0 ou em uma versão anterior?** Feche o aplicativo e faça esta primeira atualização manualmente pelos links acima. Se você usa o instalador, instale por cima no mesmo computador e na mesma conta do Windows. Se usa a versão portátil, substitua o arquivo antigo pelo novo.

Na **1.7.0**, clique em **Nova versão** ou **Atualizações → Verificar atualizações** para obter a versão mais recente. Na versão instalada, escolha **Baixar atualização** e, quando estiver pronto, **Instalar e reiniciar**.

A partir da 1.7.1, o botão fica mais discreto. O aplicativo continua consultando o GitHub ao abrir. Um ponto verde nas duas setas circulares ao lado de **Aparência** indica que há uma versão nova. Clique nas setas para ver as novidades ou escolher **Verificar atualizações**.

- **Me lembre depois** dispensa o destaque até a próxima abertura. Você pode voltar ao botão quando quiser.
- **Versão instalada** — clique em **Baixar atualização**. Só clique em **Instalar e reiniciar** quando estiver pronto para fechar e reabrir o aplicativo.
- **Versão portátil** — clique em **Baixar portátil**. O navegador baixa o novo arquivo. Feche o aplicativo antes de substituir o anterior.
- **Durante o culto** — o destaque fica oculto e o aplicativo bloqueia o início do download e da instalação enquanto a projeção, o cronômetro (mesmo pausado) ou o pedido de silêncio estiverem ativos. O aviso fica só no painel. Sem internet, o relógio e os avisos continuam funcionando.

O aplicativo mantém as preferências locais e faz um backup antes de instalar pelo painel ou abrir o download portátil. Se o perfil abrir sem preferências, ele tenta recuperar a cópia local. A sessão em andamento não é retomada após fechar.

<details>
<summary>Ver exemplo de uma atualização futura</summary>

![Simulação do painel com versão de exemplo, novidades, opção de adiar e botão de download](docs/imagens/atualizacoes.png)

</details>

## Primeiros passos

1. **Conecte o projetor.** No Windows, pressione <kbd>Win</kbd> + <kbd>P</kbd> e escolha **Estender**. Assim, o painel fica no computador e a igreja vê apenas a apresentação.
2. **Escolha a tela.** Abra o aplicativo e selecione o projetor na lista ao lado de **Projetar**.
3. **Confira as etapas.** O programa começa com 55 minutos, divididos em 10 de Confraternização, 30 de Estudo da Lição e 15 de Pastoreiro. Clique no nome, na cor ou nos minutos para ajustar.
4. **Clique em Projetar.** Confira se a mensagem “Começaremos em breve” apareceu no telão. A contagem só começa quando você clicar em **Iniciar**.
5. **Clique em Iniciar.** O relógio avança pelas etapas automaticamente. Durante o programa, use **Pausar**, **Retomar**, **−5 min** ou **+5 min** conforme precisar.

> [!TIP]
> **Precisa encerrar às 10h20?** Primeiro ajuste as etapas. Depois digite `10:20` em **Término** e clique em **Iniciar**. Se mudar os minutos de uma etapa antes de começar, confira o horário novamente. Uma pausa adia o término pelo tempo que o relógio ficou parado.

Para incluir mais um momento, clique em **Adicionar etapa**. Use **Editar** para reordenar, desativar ou remover etapas e **Pronto** para voltar.

## Projeção

O telão mostra a etapa atual e quanto falta para ela acabar. Em **Aparência**, escolha o relógio que a igreja vai ver.

| Analógico | Digital | Anel com tempo total |
| :---: | :---: | :---: |
| ![Ponteiro e arcos por etapa sobre montanhas ao anoitecer](docs/imagens/analogico.png) | ![Tempo total em números grandes durante o Estudo da Lição](docs/imagens/digital.png) | ![Relógio em anel no tema Marfim durante a Confraternização](docs/imagens/anel.png) |
| Cada cor representa uma etapa. | O tempo restante ganha destaque. | Os números e os arcos aparecem juntos. |

**Experimente antes de projetar.** Edite o título, escolha o fundo e ajuste o tamanho dos textos e do relógio. A prévia usa uma programação de exemplo. Clique em **Aplicar** para atualizar a tela sem interromper a contagem.

<details>
<summary><strong>Ver a tela de aparência e as opções de ajuste</strong></summary>

![Janela de aparência com prévia, escolha do relógio, temas e controles de tamanho](docs/imagens/aparencia.png)

- Escolha Noite, Bosque, Ameixa, Marfim ou uma cor personalizada. Desmarque **Paisagem** para usar um fundo liso.
- Ajuste o título, o relógio, a etapa e o cronômetro entre 60% e 140%. Você também pode ocultar o logotipo, a barra de progresso e as animações decorativas.
- No painel principal, **Tempo da etapa** controla o cronômetro inferior. **Som ao concluir** ativa o aviso sonoro de encerramento.
- Para voltar ao visual original, clique em **Restaurar padrão** e depois em **Aplicar**.

</details>

## Pedido de silêncio

Durante o culto, você pode mostrar um aviso discreto sobre slides ou vídeos. **O termômetro é simulado e não usa o microfone.** Basta selecionar a tela e deixar o aplicativo aberto ou minimizado. Funciona mesmo com a projeção do relógio desligada.

![Modelos de pedido de silêncio lado a lado, com barras no Clássico, curvas no Sereno e onda azul no Pulso JA](docs/imagens/avisos.png)

1. Clique em **Mostrar aviso** ou pressione <kbd>Ctrl</kbd> + <kbd>Y</kbd>.
2. Conforme a igreja se aquieta, use **−** para baixar o nível ou **+** para subir. Se preferir, clique em **Reduzir aos poucos**.
3. Ao chegar ao nível 3, o aviso agradece por cinco segundos e desaparece. Para agradecer antes, pressione <kbd>Ctrl</kbd> + <kbd>Y</kbd> novamente. **Ocultar aviso** retira o cartão sem agradecimento.

> [!TIP]
> **Para fazer tudo pelo teclado**, pressione **Ctrl + Y** e depois **Ctrl + Shift + ↓**. A partir do nível inicial 8, a redução leva 15 segundos. Repita o segundo atalho ou ajuste o nível para interromper a redução.

### Personalize cada modelo

Em **Pedido de silêncio → Personalizar**, escolha **Clássico**, **Sereno** ou **Pulso JA**. Cada modelo guarda o canto da tela, o tamanho de 70% a 160% e duas frases de até 80 caracteres. Alterne entre **Pedido** e **Agradecimento** para conferir as mensagens antes de clicar em **Aplicar**.

![Prévia do aviso no canto superior esquerdo com tamanho de 145% e campos separados para pedido e agradecimento](docs/imagens/personalizar-aviso.png)

Em **Automático**, o aviso fica no canto inferior direito e sobe quando pode cobrir o nome da etapa. Deixe uma frase vazia para recuperar o texto original ou use **Restaurar este modelo** para redefinir todos os ajustes daquela aba.

## Atalhos

| Teclas | Ação | Onde funciona |
| --- | --- | --- |
| **Espaço** | Iniciar, pausar ou retomar | Painel |
| **←** ou **→** | Tirar ou acrescentar 5 minutos | Painel |
| **Esc** | Fechar a personalização ou a projeção | Painel |
| **Ctrl + Y** | Mostrar o pedido ou encerrar agradecendo | Mesmo minimizado |
| **−** ou **+** | Baixar ou subir o nível | Com o aviso ativo |
| **Ctrl + ↓** ou **Ctrl + ↑** | Baixar ou subir o nível | Com o aviso ativo |
| **Ctrl + →** | Trocar o modelo | Com o aviso ativo |
| **Ctrl + Shift + ↓** | Iniciar ou parar a redução gradual | Com o aviso ativo |

**Para trocar o atalho**, clique em **Ctrl + Y** ao lado de **Pedido de silêncio**, pressione a nova combinação e clique em **Salvar**. Use Ctrl ou Alt com uma letra e, se quiser, Shift. Escolha uma combinação que não precise usar em outros programas enquanto o aplicativo estiver aberto.

## Dúvidas

<details>
<summary><strong>O painel está aparecendo no telão. Como resolver?</strong></summary>

Pressione **Win + P** e escolha **Estender**. Clique em **Encerrar projeção** se ela estiver aberta, selecione o outro monitor no painel e clique em **Projetar**.

</details>

<details>
<summary><strong>O aviso não aparece sobre o vídeo. O que conferir?</strong></summary>

Confira o monitor selecionado e teste **Mostrar aviso**. Alguns reprodutores em tela cheia exclusiva podem cobrir o aviso. Experimente uma janela maximizada ou o modo de tela cheia sem bordas.

</details>

<details>
<summary><strong>O atalho está indisponível. Como corrigir?</strong></summary>

Feche outras cópias do aplicativo, inclusive a versão portátil. Se outro programa já estiver usando a combinação, escolha um novo atalho no painel.

</details>

Encontrou um problema? [Conte o que aconteceu](https://github.com/AlissonCpx/EscolaSabatinaTimer/issues/new) e informe a versão do Windows e o que você estava fazendo.

---

## Desenvolvimento

Use Node.js 24 com npm no Windows.

```bash
git clone https://github.com/AlissonCpx/EscolaSabatinaTimer.git
cd EscolaSabatinaTimer/app
npm ci
npm test
npm run test:electron
npm run test:updates
npm start
npm run build:all
```

O comando build:all gera o portátil e o instalador NSIS em app/dist/. Para gerar apenas um dos dois, use npm run build ou npm run build:nsis. O fluxo em `.github/workflows/tests.yml` executa as duas suítes em Windows a cada push e pull request.

Consulte [TECHSPEC.md](TECHSPEC.md) para entender a arquitetura e os testes de projeção.

## Licença

[MIT](LICENSE) · Alisson Andrade

O arquivo app/logo-ja.png é o logotipo original do Ministério Jovem, distribuído no pacote da Divisão Sul-Americana disponível no [site oficial do Ministério Jovem](https://downloads.adventistas.org/pt/ministerio-jovem/logomarcas/manual-da-marca-ja/). A licença do código não se estende à marca.
