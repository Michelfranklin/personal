/**
 * Horizonte 2027 · web app no Google Apps Script.
 *
 * Os dados ficam numa planilha Google Sheets da sua conta e os arquivos
 * originais numa pasta do seu Google Drive. O app roda com a sua conta e é
 * publicado com acesso "Somente eu" (ver appsscript.json e o guia).
 *
 * Funções que você executa no editor:
 *   configurar()  → cria (ou completa) planilha, abas, pasta e dados iniciais.
 * Funções chamadas pela interface (google.script.run):
 *   api_listarPesos(), api_adicionarPeso(registro), api_excluirPeso(id, motivo)
 */

var FUSO = 'America/Sao_Paulo';
var NOME_PLANILHA = 'Horizonte 2027 – Dados';
var NOME_PASTA = 'Horizonte 2027';
var NOME_SUBPASTA_ORIGINAIS = 'Originais';

/** Abas e colunas. Datas são gravadas como texto ISO (aaaa-mm-dd) para não sofrer conversão de fuso. */
var ABAS = {
  Resultados: [
    'id', 'indicador', 'valor', 'texto_original', 'unidade', 'estado',
    'data_medicao', 'hora_medicao', 'precisao_data', 'data_pendente',
    'fonte', 'natureza', 'registrado_em', 'arquivo_id', 'status_revisao',
    'observacao', 'excluido_em', 'motivo_exclusao',
  ],
  Indicadores: ['codigo', 'nome', 'grupo', 'unidade_padrao', 'observacao'],
  Metas: ['versao', 'cenario', 'data_marco', 'peso_kg', 'central', 'vigente_desde', 'motivo'],
  Tratamentos: ['id', 'medicamento', 'status', 'dose', 'unidade', 'via', 'frequencia_prescrita', 'inicio', 'fim', 'observacao'],
  Aplicacoes: ['id', 'tratamento_id', 'data_hora', 'dose', 'unidade', 'confirmada', 'efeitos_adversos', 'observacao'],
  Arquivos: ['id', 'nome', 'drive_file_id', 'tipo', 'sha256', 'recebido_em', 'status', 'observacao'],
  Historico: ['quando', 'origem', 'aba', 'linha', 'registro_id', 'campo', 'valor_anterior', 'valor_novo', 'motivo'],
};

var COLUNAS_TEXTO = {
  Resultados: ['id', 'texto_original', 'data_medicao', 'hora_medicao', 'registrado_em', 'excluido_em'],
  Metas: ['data_marco', 'vigente_desde'],
  Tratamentos: ['id', 'inicio', 'fim'],
  Aplicacoes: ['id', 'tratamento_id', 'data_hora'],
  Arquivos: ['id', 'recebido_em'],
};

var FONTES_PESO = ['manual', 'fitdays', 'inbody', 'outra'];

/* ===================== Web app ===================== */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Horizonte 2027')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ===================== Configuração ===================== */

function configurar() {
  var props = PropertiesService.getScriptProperties();
  var ss = planilha_(true);
  props.setProperty('PLANILHA_ID', ss.getId());

  // Pasta no Drive: "Horizonte 2027/Originais", com a planilha dentro de "Horizonte 2027".
  var pasta = pastaPorPropriedade_('PASTA_ID') || DriveApp.createFolder(NOME_PASTA);
  props.setProperty('PASTA_ID', pasta.getId());
  var originais = pastaPorPropriedade_('PASTA_ORIGINAIS_ID') || pasta.createFolder(NOME_SUBPASTA_ORIGINAIS);
  props.setProperty('PASTA_ORIGINAIS_ID', originais.getId());
  DriveApp.getFileById(ss.getId()).moveTo(pasta);

  Object.keys(ABAS).forEach(function (nome) { garantirAba_(ss, nome, ABAS[nome]); });
  var padrao = ss.getSheetByName('Sheet1') || ss.getSheetByName('Página1');
  if (padrao && ss.getSheets().length > 1) ss.deleteSheet(padrao);

  semearSeVazio_(ss);
  instalarGatilhoEdicao_(ss);

  Logger.log('Planilha: ' + ss.getUrl());
  Logger.log('Pasta de originais: ' + originais.getUrl());
}

function planilha_(criarSeNecessario) {
  var id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  if (id) return SpreadsheetApp.openById(id);
  var ativa = SpreadsheetApp.getActiveSpreadsheet(); // quando o script está vinculado a uma planilha
  if (ativa) return ativa;
  if (!criarSeNecessario) throw new Error('Execute configurar() no editor do Apps Script antes de usar o app.');
  var ss = SpreadsheetApp.create(NOME_PLANILHA);
  ss.setSpreadsheetTimeZone(FUSO);
  return ss;
}

function pastaPorPropriedade_(chave) {
  var id = PropertiesService.getScriptProperties().getProperty(chave);
  if (!id) return null;
  try { return DriveApp.getFolderById(id); } catch (e) { return null; }
}

function garantirAba_(ss, nome, colunas) {
  var aba = ss.getSheetByName(nome) || ss.insertSheet(nome);
  var atual = aba.getRange(1, 1, 1, colunas.length).getValues()[0];
  if (atual.join('') === '') {
    aba.getRange(1, 1, 1, colunas.length).setValues([colunas]).setFontWeight('bold');
    aba.setFrozenRows(1);
  }
  (COLUNAS_TEXTO[nome] || []).forEach(function (col) {
    var i = colunas.indexOf(col) + 1;
    aba.getRange(2, i, aba.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  // Proteção "somente aviso": editar à mão continua possível, mas o Sheets pede confirmação.
  if (aba.getProtections(SpreadsheetApp.ProtectionType.SHEET).length === 0) {
    aba.protect().setDescription('Editado pelo app Horizonte 2027. Edições manuais ficam no Histórico.').setWarningOnly(true);
  }
  return aba;
}

function semearSeVazio_(ss) {
  var ind = ss.getSheetByName('Indicadores');
  if (ind.getLastRow() < 2) {
    ind.getRange(2, 1, 4, 5).setValues([
      ['peso', 'Peso corporal', 'Antropometria', 'kg', ''],
      ['cintura', 'Circunferência da cintura', 'Antropometria', 'cm', 'Registrar ponto anatômico'],
      ['gordura_pct', 'Gordura corporal (%)', 'Composição corporal', '%', 'Sempre com método/fonte'],
      ['hba1c', 'Hemoglobina glicada', 'Diabetes', '%', 'Referência do laudo'],
    ]);
  }

  var metas = ss.getSheetByName('Metas');
  if (metas.getLastRow() < 2) {
    var marcos = ['2026-12-16', '2027-03-31', '2027-06-30', '2027-09-30', '2027-12-31'];
    var cenarios = { Otimista: [120, 114, 109, 105, 102], Realista: [120, 116, 112, 109, 106], Pessimista: [120, 118, 116, 114, 112] };
    var linhas = [];
    Object.keys(cenarios).forEach(function (c) {
      marcos.forEach(function (d, i) {
        linhas.push([1, c, d, cenarios[c][i], c === 'Realista', '2026-12-16', 'Planejamento inicial do Horizonte 2027']);
      });
    });
    metas.getRange(2, 1, linhas.length, 7).setValues(linhas);
  }

  var res = ss.getSheetByName('Resultados');
  if (res.getLastRow() < 2) {
    [
      { id: 'seed-inbody-2026-01-09', date: '2026-01-09', kg: 123.4, source: 'inbody', enteredOn: '2026-12-16', note: 'Laudo InBody de 09/01/2026 (contexto do projeto)' },
      { id: 'seed-fitdays-2026-12-11', date: '2026-12-11', time: '07:38', kg: 121.9, source: 'fitdays', enteredOn: '2026-12-16', note: 'Print Fitdays: o print mostra só dia e mês; ano inferido pelo envio', datePending: true },
      { id: 'seed-manual-2026-12-16', date: '2026-12-16', kg: 120, source: 'manual', enteredOn: '2026-12-16', note: 'Peso inicial do projeto informado pelo usuário' },
    ].forEach(function (r) { res.appendRow(linhaPeso_(r)); });
  }
}

function instalarGatilhoEdicao_(ss) {
  var existe = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'registrarEdicaoManual'; });
  if (!existe) ScriptApp.newTrigger('registrarEdicaoManual').forSpreadsheet(ss).onEdit().create();
}

/** Gatilho: toda edição feita à mão na planilha vai para a aba Historico. */
function registrarEdicaoManual(e) {
  if (!e || !e.range) return;
  var aba = e.range.getSheet();
  if (aba.getName() === 'Historico' || e.range.getRow() === 1) return;
  var colunas = ABAS[aba.getName()];
  var id = colunas && colunas[0] === 'id' ? aba.getRange(e.range.getRow(), 1).getValue() : '';
  var campo = colunas ? (colunas[e.range.getColumn() - 1] || '') : '';
  if (e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) campo = 'intervalo ' + e.range.getA1Notation();
  historico_(aba.getParent(), 'manual', aba.getName(), e.range.getRow(), id, campo,
    e.oldValue === undefined ? '' : e.oldValue, e.value === undefined ? '(várias células ou valor apagado)' : e.value, '');
}

function historico_(ss, origem, aba, linha, id, campo, antes, depois, motivo) {
  ss.getSheetByName('Historico').appendRow([agora_(), origem, aba, linha, id, campo, String(antes), String(depois), motivo || '']);
}

/* ===================== API usada pela interface ===================== */

function api_listarPesos() {
  var aba = planilha_(false).getSheetByName('Resultados');
  if (aba.getLastRow() < 2) return [];
  var col = indice_(ABAS.Resultados);
  return aba.getRange(2, 1, aba.getLastRow() - 1, ABAS.Resultados.length).getValues()
    .filter(function (l) { return l[col.indicador] === 'peso' && l[col.estado] === 'informado' && !l[col.excluido_em]; })
    .map(function (l) {
      var r = {
        id: String(l[col.id]),
        date: dataIso_(l[col.data_medicao]),
        kg: Number(l[col.valor]),
        source: String(l[col.fonte]),
        enteredOn: dataIso_(l[col.registrado_em]).slice(0, 10),
      };
      var hora = horaTexto_(l[col.hora_medicao]);
      if (hora) r.time = hora;
      if (l[col.observacao]) r.note = String(l[col.observacao]);
      if (l[col.data_pendente] === true) r.datePending = true;
      return r;
    });
}

function api_adicionarPeso(r) {
  validarPeso_(r);
  return comTrava_(function (ss) {
    var aba = ss.getSheetByName('Resultados');
    var ids = aba.getLastRow() < 2 ? [] : aba.getRange(2, 1, aba.getLastRow() - 1, 1).getValues().map(function (l) { return String(l[0]); });
    if (ids.indexOf(String(r.id)) >= 0) return; // reenvio do mesmo registro
    aba.appendRow(linhaPeso_(r));
    historico_(ss, 'app', 'Resultados', aba.getLastRow(), r.id, 'criação', '', r.kg + ' kg em ' + r.date + ' (' + r.source + ')', '');
  });
}

function api_excluirPeso(id, motivo) {
  return comTrava_(function (ss) {
    var aba = ss.getSheetByName('Resultados');
    var col = indice_(ABAS.Resultados);
    var linhas = aba.getLastRow() < 2 ? [] : aba.getRange(2, 1, aba.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < linhas.length; i++) {
      if (String(linhas[i][0]) === String(id)) {
        var n = i + 2;
        // Exclusão lógica: a linha original fica preservada.
        aba.getRange(n, col.excluido_em + 1).setValue(agora_());
        aba.getRange(n, col.motivo_exclusao + 1).setValue(motivo || '');
        historico_(ss, 'app', 'Resultados', n, id, 'exclusão', '', 'marcado como excluído', motivo);
        return;
      }
    }
    throw new Error('Registro não encontrado: ' + id);
  });
}

/* ===================== Auxiliares ===================== */

function linhaPeso_(r) {
  var v = {
    id: r.id, indicador: 'peso', valor: r.kg, texto_original: String(r.kg).replace('.', ','), unidade: 'kg',
    estado: 'informado', data_medicao: r.date, hora_medicao: r.time || '',
    precisao_data: r.time ? 'datahora' : 'dia', data_pendente: !!r.datePending,
    fonte: r.source, natureza: r.source === 'manual' ? 'relatado' : 'observado',
    registrado_em: r.enteredOn || agora_().slice(0, 10), arquivo_id: '',
    status_revisao: r.source === 'manual' ? 'confirmado' : 'pendente',
    observacao: r.note || '', excluido_em: '', motivo_exclusao: '',
  };
  return ABAS.Resultados.map(function (c) { return v[c]; });
}

function validarPeso_(r) {
  if (!r || typeof r !== 'object') throw new Error('Registro inválido.');
  if (!/^[\w-]{1,64}$/.test(String(r.id))) throw new Error('Identificador inválido.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.date))) throw new Error('Data inválida: use aaaa-mm-dd.');
  if (r.date > agora_().slice(0, 10)) throw new Error('A data da medição está no futuro.');
  if (r.time && !/^\d{2}:\d{2}$/.test(String(r.time))) throw new Error('Horário inválido: use hh:mm.');
  if (typeof r.kg !== 'number' || !isFinite(r.kg) || r.kg < 30 || r.kg > 300) throw new Error('Peso fora da faixa esperada (30–300 kg).');
  if (FONTES_PESO.indexOf(r.source) < 0) throw new Error('Fonte desconhecida.');
  if (r.note && String(r.note).length > 500) throw new Error('Observação muito longa (máx. 500 caracteres).');
}

function comTrava_(fn) {
  var trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try { return fn(planilha_(false)); } finally { trava.releaseLock(); }
}

function indice_(colunas) {
  var m = {};
  colunas.forEach(function (c, i) { m[c] = i; });
  return m;
}

function agora_() {
  return Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd'T'HH:mm:ss");
}

function dataIso_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, FUSO, 'yyyy-MM-dd');
  return String(v || '');
}

function horaTexto_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, FUSO, 'HH:mm');
  return String(v || '');
}
