# Escola Sabatina Timer

Aplicativo para Windows com um painel para o operador e uma tela de projeção em tela cheia. O programa divide o tempo entre as etapas da Escola Sabatina e mostra o andamento de cada uma.

## Como usar

1. Abra o executável portátil e selecione o monitor do projetor.
2. Clique na cor, no nome ou nos minutos de cada etapa para personalizar o programa. Use as setas para reordenar as etapas antes de iniciar.
3. Clique em **Personalizar apresentação**. Confira o resultado na prévia e clique em **Aplicar**. Para descartar as alterações, use **Cancelar** ou Esc.
4. Clique em **Projetar neste monitor**. Escolha uma hora final para hoje ou deixe o programa calcular o término pela soma das durações.
5. Clique em **Iniciar**. Use o painel para ajustar o tempo, pausar, retomar ou reiniciar. A pausa congela o tempo restante e adia o término pela duração da pausa.

O padrão é de 10 minutos para Confraternização, 30 para Estudo da Lição e 15 para Pastoreiro. A hora salva aparece como referência ao reabrir o aplicativo. Para fixar um horário, edite o campo antes de iniciar. Alterar uma duração volta a calcular o término pela soma dos minutos.

## Personalizar apresentação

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
