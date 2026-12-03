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

// ---------- Tarefas ----------
export const COLUNAS_TAREFA = ["Atrasadas", "Hoje", "Próximos 7 dias", "Depois", "Concluídas"];

// Soma dias a uma data yyyy-mm-dd, sem depender do fuso do navegador.
export function addDias(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Em qual coluna a tarefa aparece, com base no vencimento e na data de hoje.
export function colunaDaTarefa(t, hoje) {
  if (t.concluida) return "Concluídas";
  if (t.vencimento < hoje) return "Atrasadas";
  if (t.vencimento === hoje) return "Hoje";
  if (t.vencimento <= addDias(hoje, 7)) return "Próximos 7 dias";
  return "Depois";
}

// Novo vencimento quando o cartão é solto numa coluna. Atrasadas e Concluídas não têm data aqui.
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
