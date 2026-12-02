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
