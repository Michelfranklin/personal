# Horizonte 2027 · Saúde (MVP)

Primeira versão das telas **Visão geral** e **Evolução** descritas no contexto do projeto.

- Entrada manual de peso (vírgula decimal, data/horário da medição, fonte, observação) com aviso de possível duplicidade.
- Gráfico do peso observado contra os cenários otimista (102 kg), realista (106 kg) e pessimista (112 kg) em 31/12/2027, a partir de 120 kg em 16/12/2026.
- Entre os marcos trimestrais, a linha é tracejada e identificada como trajetória ilustrativa.
- Fontes diferentes (relato manual, Fitdays, InBody) não são ligadas na mesma linha.

## Rodar

```bash
cd horizonte-saude
npm install
npm run dev     # http://localhost:5173
npm test        # testes da lógica (cenários, duplicidade, média de 4 semanas)
npm run build   # gera dist/ estático
```

## Limites desta versão

- Os dados ficam só no `localStorage` do navegador: não há login, servidor nem backup.
- Sem edição de registros (apenas exclusão) e sem edição/versionamento de metas na interface.
- Cintura e HbA1c aparecem como "Sem registro" até as telas Corpo e Exames existirem.
