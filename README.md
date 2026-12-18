# Escola Sabatina Timer

Aplicativo para Windows com um painel para o operador e uma tela de projeção em tela cheia. O programa divide o tempo entre as etapas da Escola Sabatina e mostra o andamento de cada uma.

## Como usar

1. Abra o executável portátil e selecione o monitor do projetor.
2. Clique na cor, no nome ou nos minutos de cada etapa para personalizar o programa. Clique em **Editar** para desativar, remover ou reordenar as etapas. Clique em **Pronto** para voltar aos minutos.
3. Clique em **Aparência**. Confira o resultado na prévia e clique em **Aplicar**. Para descartar as alterações, use **Cancelar** ou Esc.
4. Clique em **Projetar**. Escolha uma hora final para hoje ou deixe o programa calcular o término pela soma das durações.
5. Clique em **Iniciar**. Use o painel para ajustar o tempo, pausar, retomar ou reiniciar. A pausa congela o tempo restante e adia o término pela duração da pausa.

O padrão é de 10 minutos para Confraternização, 30 para Estudo da Lição e 15 para Pastoreiro. O campo Término mostra a previsão para uma sessão iniciada agora. Para fixar um horário, edite o campo antes de iniciar. Alterar uma duração volta a calcular o término pela soma dos minutos.

## Pedido de silêncio

1. Selecione o monitor do culto no topo do painel. Basta manter o aplicativo aberto ou minimizado. Não é preciso clicar em **Projetar** nem iniciar o relógio.
2. Clique em **Mostrar aviso** ou pressione **Ctrl + Y**. O canto da tela escolhida mostra barras animadas e a frase “Um pouco de silêncio, por favor”.
3. Conforme a igreja se aquieta, pressione **−**. Se precisar subir o nível, use **+**. Também há dois botões ao lado das barras no painel.
4. Ao chegar ao nível 3 de 10, a mensagem “Obrigado pelo silêncio!” aparece por cinco segundos e desaparece suavemente. Pressione o atalho novamente ou clique em **Agradecer** para iniciar a mesma despedida em qualquer nível. As barras continuam se movendo suavemente até o aviso desaparecer. Para retirar sem agradecer, clique em **Ocultar aviso**.

A escala vai até 10 e começa em 8. O operador reduz o nível manualmente. A animação varia sozinha e não usa microfone. As barras do painel permitem preparar o nível antes de exibir o aviso. A janela transparente deixa os cliques passarem para a apresentação. O aviso aparece em um monitor por vez.

Para mudar o atalho, clique em **Ctrl + Y** ao lado de Pedido de silêncio, pressione a combinação desejada e clique em **Salvar**. Use Ctrl ou Alt e uma letra, com Shift se desejar. A preferência fica salva no computador. O atalho é global e fica reservado pelo aplicativo enquanto ele estiver aberto. Se você usa Ctrl + Y para refazer edições em outros programas, escolha outra combinação. As teclas + e − ficam reservadas apenas enquanto as barras estiverem visíveis. Se o Windows recusar uma combinação, o painel avisa.

Antes do culto, teste com o programa de apresentação. Se um vídeo em tela cheia exclusiva cobrir o aviso, use uma janela maximizada ou tela cheia sem bordas.

## Aparência

Antes do início aparece “Começaremos em breve”. Durante a sessão, a projeção mostra a etapa atual e sua posição na sequência. Ao final, o relógio dá lugar à mensagem “Concluído”.

Em **Aparência**, desmarque **Paisagem** para usar apenas a cor de fundo escolhida. Desmarque **Animações** para retirar o movimento da luz e as transições decorativas do relógio. Os números e o ponteiro continuam acompanhando a contagem.

- **Analógico** mostra o ponteiro e os arcos coloridos.
- **Digital** destaca o tempo total restante em números grandes.
- **Anel com tempo total** combina os arcos, o marcador de progresso e os números.
- Use os fundos Noite, Bosque, Ameixa ou Marfim, ou escolha outra cor. O texto se adapta ao contraste.
- Edite o título, o logotipo visível e a barra de progresso. Ajuste separadamente o tamanho do título, do relógio, da etapa e do cronômetro entre 60% e 140%.
- O cronômetro inferior indica quanto falta para terminar a etapa atual. Sua visibilidade e o som de conclusão ficam no painel principal.
- A prévia usa dados de exemplo. Aplicar o visual durante uma sessão preserva o tempo e a pausa. Para recuperar o visual original, clique em **Restaurar padrão** e em **Aplicar**.

As preferências são locais. As fontes Inter e Poppins acompanham o aplicativo e funcionam sem internet.

## Atalhos

| Tecla | Ação |
| --- | --- |
| Espaço | Iniciar, pausar ou retomar |
| ← / → | Remover ou adicionar 5 minutos |
| Ctrl + Y | Mostrar o pedido de silêncio ou encerrar agradecendo |
| − / + | Ajustar o nível do aviso visível |
| Esc | Fechar a personalização ou a projeção |

Os atalhos de tempo ficam suspensos ao editar campos ou personalizar a apresentação.

## Desenvolvimento

Use Node.js 24 com npm no Windows.

```bash
git clone https://github.com/AlissonCpx/EscolaSabatinaTimer.git
cd EscolaSabatinaTimer/app
npm ci
npm test
npm run test:electron
npm start
npm run build
```

O executável portátil é gerado em `app/dist/EscolaSabatinaTimer.exe`. O fluxo em `.github/workflows/tests.yml` executa as duas suítes em Windows a cada push e pull request.

Consulte [TECHSPEC.md](TECHSPEC.md) para entender a arquitetura e os testes de projeção.

## Licença

[MIT](LICENSE) · Alisson Andrade
