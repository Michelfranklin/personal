# Publicar o Horizonte 2027 na sua conta Google

Tempo estimado: 10 minutos. Tudo fica na sua conta: o script, a planilha e a pasta do Drive.

## Antes de começar

- Ative a **verificação em duas etapas** da sua conta Google. A segurança dos dados depende dela.
- Tenha em mãos os arquivos desta pasta: `Code.gs`, `Index.html` e `appsscript.json`.

## Passo a passo (sem instalar nada)

1. Abra [script.google.com](https://script.google.com) e clique em **Novo projeto**. Renomeie para `Horizonte 2027`.
2. Em **Configurações do projeto** (ícone de engrenagem), marque **Mostrar o arquivo de manifesto "appsscript.json" no editor**.
3. No editor, substitua o conteúdo de:
   - `Código.gs` pelo conteúdo de `Code.gs`;
   - `appsscript.json` pelo conteúdo de `appsscript.json`.
4. Clique em **+ → HTML**, nomeie o arquivo como `Index` (o editor acrescenta `.html`) e cole o conteúdo de `Index.html`.
5. Salve. Na barra superior, escolha a função **configurar** e clique em **Executar**.
   - O Google vai pedir autorização. Como o script é seu, aparece o aviso "O Google não verificou este app": clique em **Avançado → Acessar Horizonte 2027 (não seguro)** e autorize.
   - O script pede acesso a planilhas, ao Drive (para criar a pasta e guardar os originais) e a gatilhos (para registrar edições manuais).
   - No **Registro de execução** aparecem os links da planilha e da pasta. A pasta `Horizonte 2027` fica na raiz do seu Drive, com a planilha e a subpasta `Originais`.
6. Clique em **Implantar → Nova implantação → Tipo: App da Web**.
   - **Executar como:** Eu.
   - **Quem pode acessar:** Somente eu.
   - Clique em **Implantar** e copie a URL que termina em `/exec`.
7. Abra a URL no celular e no computador. No celular, use **Adicionar à tela inicial** para ter um atalho.

## Atualizar depois de uma mudança no código

Cole os arquivos novos por cima dos antigos e use **Implantar → Gerenciar implantações → Editar (lápis) → Versão: Nova versão**. A URL continua a mesma.

Alternativa para quem usa terminal: com o [clasp](https://github.com/google/clasp) (`npm i -g @google/clasp`, `clasp login`, `clasp clone <id-do-script>` nesta pasta), basta `clasp push` e `clasp deploy -i <id-da-implantação>`.

## Como os dados ficam guardados

| Aba | Conteúdo |
|---|---|
| Resultados | Uma linha por medição. Peso já está ligado ao app; cintura, exames e composição usam a mesma aba nas próximas versões. |
| Indicadores | Catálogo de indicadores e unidades padrão. |
| Metas | Marcos dos três cenários por versão. Nova versão = novas linhas; as anteriores não mudam. |
| Tratamentos / Aplicacoes | Reservadas para a tela de tratamentos. |
| Arquivos | Reservada para os originais enviados à pasta `Originais`. |
| Historico | Toda criação e exclusão feita pelo app e toda edição manual na planilha. |

Regras importantes:

- **Exclusão é lógica:** a linha continua na planilha, com `excluido_em` e `motivo_exclusao` preenchidos.
- **Datas ficam como texto** `aaaa-mm-dd` para não mudarem com fuso ou formato regional.
- As abas têm **proteção com aviso**: editar à mão é possível, mas o Sheets pede confirmação e a edição vai para o `Historico`. Validações do app (faixa de peso, data no futuro, fonte) não se aplicam a edições manuais.

## Backup e exportação

- O Drive mantém o histórico de versões da planilha (**Arquivo → Histórico de versões**).
- Para uma cópia completa, baixe a pasta `Horizonte 2027` pelo Drive ou use **Arquivo → Fazer download** (XLSX ou CSV) na planilha.
- Para apagar tudo, exclua a pasta `Horizonte 2027` e o projeto no Apps Script, e esvazie a lixeira do Drive.
