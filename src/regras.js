// Regras de negócio puras (sem Firebase). Mesmas regras validadas no protótipo.
export const ESTAGIOS_LEAD = ["Novo", "Tentativa", "Conectado", "Reunião Agendada", "Qualificado", "Desqualificado"];
export const TIPOS_LEAD = ["Novo negócio", "Upsell", "Re-tentativa"];
export const ORIGENS_LEAD = [
  "Pesquisa orgânica", "Pesquisa paga", "E-mail marketing", "Redes sociais orgânicas", "Indicações",
  "Outras campanhas", "Tráfego direto", "Fontes offline", "Redes sociais pagas", "Referências de IA",
];
export const ETIQUETAS_LEAD = ["Quente", "Morno", "Frio"];

// Valida um lead antes de gravar. `empresas` e `contatos` são as listas carregadas do Firestore.
export function validarLead(lead, empresas, contatos, leadsAtivos) {
  const empresa = empresas.find((e) => e.id === lead.empresaId);
  if (!empresa) return "Selecione uma empresa cadastrada.";
  if (!String(lead.dono || "").trim()) return "Escolha o dono do lead.";
  if (lead.contatoId) {
    const ct = contatos.find((c) => c.id === lead.contatoId);
    if (!ct || ct.empresaId !== lead.empresaId) return "O contato precisa pertencer à empresa do lead.";
  }
  if (lead.tipo && !TIPOS_LEAD.includes(lead.tipo)) return "Tipo de lead inválido.";
  if (lead.origem && !ORIGENS_LEAD.includes(lead.origem)) return "Origem inválida.";
  if (lead.etiqueta && !ETIQUETAS_LEAD.includes(lead.etiqueta)) return "Etiqueta inválida.";
  if (leadsAtivos.some((l) => l.empresaId === lead.empresaId && l.status === "ativo"))
    return "Já existe um lead ativo para esta empresa.";
  return null;
}

export function nomePadrao(empresaNome, hojeIso) {
  return `${empresaNome.trim()} ${hojeIso.slice(0, 7)}`;
}

// ---------- Cadência de leads (8 etapas, 19 dias) ----------
export const CADENCIA_PADRAO = [
  { dia: 1,  tipo: "tarefa",  canal: "LinkedIn", titulo: "Conexão - LinkedIn", tolerancia: 0 },
  { dia: 1,  tipo: "email",   canal: "E-mail",   titulo: "Primeiro e-mail (Problema)", tolerancia: 2 },
  { dia: 3,  tipo: "ligacao", canal: "Telefone", titulo: "Primeira ligação - referencia o e-mail", tolerancia: 2 },
  { dia: 5,  tipo: "email",   canal: "E-mail",   titulo: "Segundo e-mail — prova social ou dado de mercado", tolerancia: 3 },
  { dia: 8,  tipo: "tarefa",  canal: "LinkedIn", titulo: "LinkedIn - Comentário ou mensagem — nunca pitch direto", tolerancia: 3 },
  { dia: 11, tipo: "ligacao", canal: "Telefone", titulo: "Segunda ligação — ângulo diferente", tolerancia: 4 },
  { dia: 15, tipo: "tarefa",  canal: "WhatsApp", titulo: "WhatsApp — só com sinal prévio", tolerancia: 4 },
  { dia: 19, tipo: "email",   canal: "E-mail",   titulo: "Break-up e-mail — o mais poderoso da cadência", tolerancia: null },
];
export const TOTAL_ETAPAS = CADENCIA_PADRAO.length;
export const RESULTADOS_LIGACAO = ["Conectou", "Caixa postal", "Não atendeu"];

// Gera as tarefas da cadência para um lead recém-criado (estágio Novo).
export function tarefasDaCadencia(lead, hoje) {
  return CADENCIA_PADRAO.map((s, i) => ({
    leadId: lead.id, leadNome: lead.nome, empresaNome: lead.empresaNome, dono: lead.dono,
    titulo: s.titulo, tipo: s.tipo, canal: s.canal, etapa: i + 1, dia: s.dia, tolerancia: s.tolerancia,
    vencimento: addDias(hoje, s.dia - 1),
    concluida: false, concluidaEm: null, cancelada: false, resultado: null, reabordagem: false,
  }));
}

// ---------- Tarefas ----------
export const COLUNAS_TAREFA = ["Atrasadas", "Hoje", "Próximos 7 dias", "Depois", "Concluídas"];

// Soma dias a uma data yyyy-mm-dd, sem depender do fuso do navegador.
export function addDias(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diaUtil(iso) {
  const w = new Date(iso + "T00:00:00Z").getUTCDay();
  return w !== 0 && w !== 6;
}

export function addDiasUteis(iso, n) {
  let c = iso, k = 0;
  while (k < n) { c = addDias(c, 1); if (diaUtil(c)) k++; }
  return c;
}

// Limite = vencimento + tolerância em dias úteis (sem tolerância, o próprio vencimento).
export function limiteDaTarefa(t) {
  return t.tolerancia == null ? t.vencimento : addDiasUteis(t.vencimento, t.tolerancia);
}

export function estaAtrasada(t, hoje) {
  return !t.concluida && !t.cancelada && hoje > limiteDaTarefa(t);
}

// Em qual coluna a tarefa aparece.
export function colunaDaTarefa(t, hoje) {
  if (t.concluida) return "Concluídas";
  if (estaAtrasada(t, hoje)) return "Atrasadas";
  if (t.vencimento <= hoje) return "Hoje";
  if (t.vencimento <= addDias(hoje, 7)) return "Próximos 7 dias";
  return "Depois";
}

// Novo vencimento quando o cartão é solto numa coluna.
export function vencimentoDaColuna(coluna, hoje) {
  return { "Hoje": hoje, "Próximos 7 dias": addDias(hoje, 3), "Depois": addDias(hoje, 15) }[coluna] || null;
}

export function validarTarefa(tarefa, leadsAtivos) {
  if (!String(tarefa.titulo || "").trim()) return "Descreva a tarefa.";
  if (!leadsAtivos.some((l) => l.id === tarefa.leadId)) return "Selecione um lead ativo.";
  if (!tarefa.vencimento) return "Informe o vencimento.";
  if (!tarefa.dono) return "Escolha o responsável.";
  return null;
}
