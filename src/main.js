import "./styles.css";
import { observarSessao, entrarComGoogle, sair } from "./auth.js";
import { ouvir, criar, atualizar } from "./db.js";
import {
  ESTAGIOS_LEAD, TIPOS_LEAD, ORIGENS_LEAD, ETIQUETAS_LEAD, validarLead, nomePadrao,
  COLUNAS_TAREFA, colunaDaTarefa, vencimentoDaColuna, validarTarefa,
  TOTAL_ETAPAS, RESULTADOS_LIGACAO, tarefasDaCadencia,
} from "./regras.js";

const app = document.getElementById("app");
const USUARIOS = ["Antony", "Joel", "Felipe"];
const estado = { sessao: null, empresas: [], contatos: [], leads: [], tarefas: [], filtroDono: "", aba: "leads", erro: "", erroTarefa: "" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoje = () => new Date().toLocaleDateString("sv-SE");
const formatarData = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");
const ABAS = { leads: "Leads", empresas: "Empresas", contatos: "Contatos", tarefas: "Tarefas" };

// Encerramentos de lead (mesmos estados do protótipo)
const ACOES_LEAD = {
  respondeu: { status: "respondeu", estagio: "Conectado", motivo: "resposta humana", rotulo: "Respondeu" },
  reuniao: { status: "reuniao", estagio: "Reunião Agendada", motivo: "reunião agendada", rotulo: "Reunião agendada" },
  negativa: { status: "desqualificado", estagio: "Desqualificado", motivo: "resposta negativa", rotulo: "Sem interesse" },
};

function desenhar() {
  if (!estado.sessao) return telaLogin();
  const conteudo = { leads: telaLeads, empresas: telaEmpresas, contatos: telaContatos, tarefas: telaTarefas }[estado.aba]();
  app.innerHTML = `
    <header><img src="/logo-startrh.png" alt="StartRH">
      <span>${esc(estado.sessao.email)} ${estado.sessao.master ? "· master" : ""} &nbsp;<button class="sec" id="sair">Sair</button></span></header>
    <nav>${Object.keys(ABAS).map((a) =>
      `<button class="${estado.aba === a ? "ativo" : ""}" data-aba="${a}">${ABAS[a]}</button>`).join("")}</nav>
    <main>${conteudo}</main>`;
  app.querySelectorAll("[data-aba]").forEach((b) => b.onclick = () => { estado.aba = b.dataset.aba; estado.erro = ""; desenhar(); });
  document.getElementById("sair").onclick = () => sair();
  ligarFormularios();
}

function telaLogin() {
  app.innerHTML = `
    <main><div class="card" style="max-width:420px;margin:48px auto;text-align:center">
      <h2>Entrar</h2>
      <p>Use sua conta <strong>@startrh.io</strong>.</p>
      <button class="pri" id="entrar" style="justify-self:center">Entrar com Google</button>
      <p class="erro" id="erroLogin">${esc(estado.erro)}</p>
    </div></main>`;
  document.getElementById("entrar").onclick = async () => {
    try { await entrarComGoogle(); } catch (e) { estado.erro = e.message; desenhar(); }
  };
}

function telaEmpresas() {
  return `<h2>Empresas</h2>
    <div class="card"><div class="form">
      <input id="eNome" placeholder="Nome da empresa">
      <input id="eDominio" placeholder="Domínio (ex.: acme.com.br)">
      <button class="pri" id="criarEmpresa">Criar empresa</button>
    </div><p class="erro" id="erroForm">${esc(estado.erro)}</p></div>
    <div class="card">${estado.empresas.length ? `<table><tr><th>Empresa</th><th>Domínio</th></tr>
      ${estado.empresas.map((e) => `<tr><td>${esc(e.nome)}</td><td>${esc(e.dominio)}</td></tr>`).join("")}</table>`
      : "<p>Nenhuma empresa cadastrada.</p>"}</div>`;
}

function telaContatos() {
  const opcoes = `<option value="">Selecione a empresa...</option>` + estado.empresas.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join("");
  return `<h2>Contatos</h2>
    <div class="card"><div class="form">
      <input id="cNome" placeholder="Nome"><input id="cEmail" placeholder="E-mail"><input id="cTel" placeholder="Telefone">
      <select id="cEmpresa">${opcoes}</select>
      <button class="pri" id="criarContato">Criar contato</button>
    </div><p class="erro" id="erroForm">${esc(estado.erro)}</p></div>
    <div class="card">${estado.contatos.length ? `<table><tr><th>Contato</th><th>E-mail</th><th>Empresa</th></tr>
      ${estado.contatos.map((c) => `<tr><td>${esc(c.nome)}</td><td>${esc(c.email)}</td><td>${esc((estado.empresas.find((e) => e.id === c.empresaId) || {}).nome || "")}</td></tr>`).join("")}</table>`
      : "<p>Nenhum contato cadastrado.</p>"}</div>`;
}

function telaLeads() {
  const emp = `<option value="">Selecione a empresa...</option>` + estado.empresas.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join("");
  const ctt = `<option value="">Sem contato principal</option>` + estado.contatos.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join("");
  const opts = (lista, vazio) => (vazio ? `<option value="">${vazio}</option>` : "") + lista.map((v) => `<option>${v}</option>`).join("");
  const colunas = ESTAGIOS_LEAD.map((est) => {
    const lista = estado.leads.filter((l) => l.estagio === est);
    return `<div style="min-width:0"><h4 class="tag" style="background:transparent">${est} (${lista.length})</h4>
      ${lista.map((l) => `<div class="card" style="padding:12px;margin-bottom:10px">
        <strong>${esc(l.nome)}</strong><br>${esc(l.empresaNome)}${l.contatoNome ? " · " + esc(l.contatoNome) : ""}<br>
        ${esc(l.dono)} · ${esc(l.tipo)}${l.origem ? " · " + esc(l.origem) : ""}
        ${l.status === "ativo" ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
          ${Object.entries(ACOES_LEAD).map(([k, a]) => `<button class="sec" style="padding:4px 10px;font-size:12px" data-lead="${esc(l.id)}" data-lead-acao="${k}">${a.rotulo}</button>`).join("")}
        </div>` : `<p class="tag" style="margin-top:8px">${esc(l.motivoSaida || l.status)}</p>`}
      </div>`).join("")}</div>`;
  }).join("");
  return `<h2>Leads</h2>
    <div class="card"><h3>Novo lead</h3><div class="form">
      <input id="lNome" placeholder="Nome do lead (vazio = empresa + ano-mês)">
      <select id="lEmpresa">${emp}</select>
      <select id="lContato">${ctt}</select>
      <select id="lDono">${opts(USUARIOS)}</select>
      <select id="lTipo">${opts(TIPOS_LEAD)}</select>
      <select id="lOrigem">${opts(ORIGENS_LEAD, "Origem...")}</select>
      <select id="lEtiqueta">${opts(ETIQUETAS_LEAD, "Sem etiqueta")}</select>
      <button class="pri" id="criarLead">Criar lead</button>
    </div><p class="erro" id="erroForm">${esc(estado.erro)}</p>
    <p class="tag">Ao criar, o lead entra em Novo e a cadência de ${TOTAL_ETAPAS} etapas (19 dias) gera as tarefas automaticamente.</p></div>
    <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;overflow-x:auto">${colunas}</div>`;
}

// ---------- Tarefas ----------
function cardTarefa(t) {
  const atrasada = colunaDaTarefa(t, hoje()) === "Atrasadas";
  const situacao = t.concluida
    ? `Concluída em ${formatarData(t.concluidaEm)}${t.resultado ? " · " + esc(t.resultado) : ""}`
    : `<span style="color:${atrasada ? "#B3261E" : "inherit"};font-weight:${atrasada ? 600 : 400}">${formatarData(t.vencimento)}${atrasada ? " · atrasada" : ""}</span>`;
  const ligacao = t.tipo === "ligacao";
  const acoes = t.concluida ? "" : `
    ${ligacao ? `<select id="res-${esc(t.id)}" style="margin-top:8px"><option value="">Resultado da ligação...</option>${RESULTADOS_LIGACAO.map((r) => `<option>${r}</option>`).join("")}</select>` : ""}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
      <button class="pri" data-concluir="${esc(t.id)}">Concluir</button>
      <input type="date" id="rea-${esc(t.id)}" value="${esc(t.vencimento)}" style="width:auto">
      <button class="sec" data-reagendar="${esc(t.id)}">Reagendar</button>
    </div>`;
  return `<div class="card" draggable="true" data-tarefa="${esc(t.id)}" style="padding:12px;margin-bottom:10px;cursor:grab">
    <strong>${t.etapa ? t.etapa + ". " : ""}${esc(t.titulo)}</strong><br>
    <span class="tag">${esc(t.leadNome || "")}</span><span class="tag">${esc(t.empresaNome || "")}</span>
    ${t.canal ? `<span class="tag">${esc(t.canal)}</span>` : ""}<span class="tag">${esc(t.dono)}</span><br>
    ${situacao}${acoes}</div>`;
}

function telaTarefas() {
  const ativos = estado.leads.filter((l) => l.status === "ativo");
  const leadOpts = `<option value="">Selecione o lead...</option>` + ativos.map((l) => `<option value="${esc(l.id)}">${esc(l.empresaNome)} · ${esc(l.nome)}</option>`).join("");
  const donoOpts = `<option value="">Responsável...</option>` + USUARIOS.map((u) => `<option>${u}</option>`).join("");
  const filtroOpts = `<option value="">Todos os responsáveis</option>` + USUARIOS.map((u) => `<option ${u === estado.filtroDono ? "selected" : ""}>${u}</option>`).join("");
  const hojeIso = hoje();
  const lista = estado.tarefas.filter((t) => !t.cancelada && (!estado.filtroDono || t.dono === estado.filtroDono));
  const colunas = COLUNAS_TAREFA.map((c) => {
    const itens = lista.filter((t) => colunaDaTarefa(t, hojeIso) === c);
    itens.sort(c === "Concluídas"
      ? (a, b) => (b.concluidaEm || "").localeCompare(a.concluidaEm || "")
      : (a, b) => a.vencimento.localeCompare(b.vencimento));
    const visiveis = c === "Concluídas" ? itens.slice(0, 30) : itens;
    return `<div class="coluna-tarefa" data-coluna="${c}" style="min-width:0">
      <h4 class="tag" style="background:transparent">${c} (${itens.length})</h4>
      ${visiveis.map(cardTarefa).join("") || `<p class="tag" style="background:transparent">Nenhuma</p>`}
    </div>`;
  }).join("");
  return `<h2>Tarefas</h2>
    <div class="card"><h3>Nova tarefa</h3><div class="form">
      <input id="tTitulo" placeholder="O que fazer">
      <select id="tLead">${leadOpts}</select>
      <select id="tDono">${donoOpts}</select>
      <input id="tVenc" type="date" value="${hojeIso}">
      <button class="pri" id="criarTarefa">Criar tarefa</button>
    </div><p class="erro" id="erroTarefa">${esc(estado.erroTarefa)}</p></div>
    <div class="form" style="grid-template-columns:260px"><select id="tFiltro">${filtroOpts}</select></div>
    <p class="tag">Arraste um cartão para mudar o prazo. Arraste até Concluídas para concluir (ligações: use o botão Concluir, com o resultado).</p>
    <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;overflow-x:auto">${colunas}</div>`;
}

function mostrarErroTarefa(msg) {
  estado.erroTarefa = msg;
  const p = document.getElementById("erroTarefa");
  if (p) p.textContent = msg;
}

async function executarTarefa(fn) {
  try { await fn(); estado.erroTarefa = ""; } catch (e) { mostrarErroTarefa(e.message); }
}

// Encerra o lead e cancela as tarefas pendentes dele.
async function encerrarLead(lead, status, estagio, motivo) {
  await atualizar("leads", lead.id, { status, estagio, motivoSaida: motivo });
  const pendentes = estado.tarefas.filter((t) => t.leadId === lead.id && !t.concluida && !t.cancelada);
  for (const t of pendentes) await atualizar("tarefas", t.id, { cancelada: true });
}

async function concluirTarefa(id, resultado) {
  const t = estado.tarefas.find((x) => x.id === id);
  if (!t || t.concluida || t.cancelada) throw new Error("Tarefa indisponível.");
  if (t.tipo === "ligacao" && !resultado) throw new Error("Escolha o resultado da ligação.");
  await atualizar("tarefas", id, { concluida: true, concluidaEm: hoje(), resultado: resultado || null });
  // Break-up concluído sem resposta humana: o lead vai para Desqualificado
  const lead = estado.leads.find((l) => l.id === t.leadId);
  if (lead && t.etapa === TOTAL_ETAPAS && !t.reabordagem && lead.status === "ativo") {
    await encerrarLead(lead, "desqualificado", "Desqualificado", "fim da cadência sem resposta humana");
  }
}

async function reagendarTarefa(id) {
  const data = document.getElementById(`rea-${id}`).value;
  if (!data) throw new Error("Escolha a nova data.");
  await atualizar("tarefas", id, { vencimento: data });
}

async function moverTarefa(id, coluna) {
  const t = estado.tarefas.find((x) => x.id === id);
  if (!t || t.concluida) throw new Error("Tarefa concluída não pode ser movida.");
  if (colunaDaTarefa(t, hoje()) === coluna) return;
  if (coluna === "Atrasadas") throw new Error("Uma tarefa só fica atrasada quando passa do prazo.");
  if (coluna === "Concluídas") {
    if (t.tipo === "ligacao") throw new Error("Para concluir uma ligação, escolha o resultado no cartão e clique em Concluir.");
    return concluirTarefa(id);
  }
  const destino = vencimentoDaColuna(coluna, hoje());
  if (destino) await atualizar("tarefas", id, { vencimento: destino });
}

function ligarTarefas() {
  const btn = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  btn("criarTarefa", () => executarTarefa(async () => {
    const tarefa = {
      titulo: document.getElementById("tTitulo").value.trim(),
      leadId: document.getElementById("tLead").value,
      dono: document.getElementById("tDono").value,
      vencimento: document.getElementById("tVenc").value,
    };
    const erro = validarTarefa(tarefa, estado.leads.filter((l) => l.status === "ativo"));
    if (erro) throw new Error(erro);
    const lead = estado.leads.find((l) => l.id === tarefa.leadId);
    await criar("tarefas", {
      ...tarefa, leadNome: lead.nome, empresaNome: lead.empresaNome,
      tipo: "tarefa", canal: "", etapa: null, dia: null, tolerancia: null,
      concluida: false, concluidaEm: null, cancelada: false, resultado: null, reabordagem: false,
    });
    document.getElementById("tTitulo").value = "";
  }));

  const filtro = document.getElementById("tFiltro");
  if (filtro) filtro.onchange = () => { estado.filtroDono = filtro.value; desenhar(); };

  document.querySelectorAll("[data-concluir]").forEach((b) => b.onclick = () => {
    const sel = document.getElementById(`res-${b.dataset.concluir}`);
    executarTarefa(() => concluirTarefa(b.dataset.concluir, sel ? sel.value : null));
  });
  document.querySelectorAll("[data-reagendar]").forEach((b) => b.onclick = () => executarTarefa(() => reagendarTarefa(b.dataset.reagendar)));

  document.querySelectorAll("[data-tarefa]").forEach((card) => {
    card.ondragstart = (e) => e.dataTransfer.setData("text/plain", card.dataset.tarefa);
  });
  document.querySelectorAll("[data-coluna]").forEach((col) => {
    col.ondragover = (e) => e.preventDefault();
    col.ondrop = (e) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain");
      if (id) executarTarefa(() => moverTarefa(id, col.dataset.coluna));
    };
  });
}

function ligarFormularios() {
  const btn = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  const mostrarErro = (msg) => { estado.erro = msg; const p = document.getElementById("erroForm"); if (p) p.textContent = msg; };

  btn("criarEmpresa", async () => {
    const nome = document.getElementById("eNome").value.trim();
    if (!nome) return mostrarErro("Informe o nome da empresa.");
    if (estado.empresas.some((e) => e.nome.toLowerCase() === nome.toLowerCase())) return mostrarErro("Já existe uma empresa com este nome.");
    await criar("empresas", { nome, dominio: document.getElementById("eDominio").value.trim().toLowerCase() });
    estado.erro = "";
  });

  btn("criarContato", async () => {
    const nome = document.getElementById("cNome").value.trim();
    const empresaId = document.getElementById("cEmpresa").value;
    const email = document.getElementById("cEmail").value.trim().toLowerCase();
    if (!nome) return mostrarErro("Informe o nome do contato.");
    if (!empresaId) return mostrarErro("Selecione uma empresa cadastrada.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return mostrarErro("E-mail inválido.");
    if (email && estado.contatos.some((c) => c.email === email)) return mostrarErro("Já existe um contato com este e-mail.");
    await criar("contatos", { nome, email, telefone: document.getElementById("cTel").value.trim(), empresaId });
    estado.erro = "";
  });

  btn("criarLead", async () => {
    const lead = {
      nome: document.getElementById("lNome").value.trim(),
      empresaId: document.getElementById("lEmpresa").value,
      contatoId: document.getElementById("lContato").value || null,
      dono: document.getElementById("lDono").value,
      tipo: document.getElementById("lTipo").value || TIPOS_LEAD[0],
      origem: document.getElementById("lOrigem").value,
      etiqueta: document.getElementById("lEtiqueta").value,
    };
    const ativos = estado.leads.filter((l) => l.status === "ativo");
    const erro = validarLead(lead, estado.empresas, estado.contatos, ativos);
    if (erro) return mostrarErro(erro);
    const empresa = estado.empresas.find((e) => e.id === lead.empresaId);
    const contato = estado.contatos.find((c) => c.id === lead.contatoId);
    const dados = {
      nome: lead.nome || nomePadrao(empresa.nome, hoje()),
      empresaId: lead.empresaId, empresaNome: empresa.nome,
      contatoId: lead.contatoId, contatoNome: contato ? contato.nome : "",
      dono: lead.dono, tipo: lead.tipo, origem: lead.origem, etiqueta: lead.etiqueta,
      estagio: "Novo", status: "ativo", inscricao: hoje(),
    };
    const ref = await criar("leads", dados);
    // Cadência de 8 etapas: cria as tarefas já com prazo a partir de hoje
    for (const t of tarefasDaCadencia({ id: ref.id, ...dados }, hoje())) await criar("tarefas", t);
    estado.erro = "";
  });

  document.querySelectorAll("[data-lead-acao]").forEach((b) => b.onclick = async () => {
    const lead = estado.leads.find((l) => l.id === b.dataset.lead);
    const acao = ACOES_LEAD[b.dataset.leadAcao];
    if (!lead || !acao) return;
    if (!confirm(`Marcar "${lead.nome}" como "${acao.rotulo}"? As tarefas pendentes deste lead serão canceladas.`)) return;
    await encerrarLead(lead, acao.status, acao.estagio, acao.motivo);
  });

  ligarTarefas();
}

// Carrega dados do Firestore depois do login. Começa vazio.
let pararOuvintes = [];
function iniciarDados() {
  pararOuvintes.forEach((f) => f());
  pararOuvintes = [
    ouvir("empresas", (l) => { estado.empresas = l; desenhar(); }, "nome"),
    ouvir("contatos", (l) => { estado.contatos = l; desenhar(); }, "nome"),
    ouvir("leads", (l) => { estado.leads = l; desenhar(); }),
    ouvir("tarefas", (l) => { estado.tarefas = l; desenhar(); }, "vencimento"),
  ];
}

observarSessao((sessao) => {
  estado.sessao = sessao;
  if (sessao) iniciarDados(); else { pararOuvintes.forEach((f) => f()); pararOuvintes = []; }
  desenhar();
}).catch((e) => { estado.erro = e.message; desenhar(); });
