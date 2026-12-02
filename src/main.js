import "./styles.css";
import { observarSessao, entrarComGoogle, sair } from "./auth.js";
import { ouvir, criar } from "./db.js";
import { ESTAGIOS_LEAD, TIPOS_LEAD, ORIGENS_LEAD, ETIQUETAS_LEAD, validarLead, nomePadrao } from "./regras.js";

const app = document.getElementById("app");
const USUARIOS = ["Antony", "Joel", "Felipe"];
const estado = { sessao: null, empresas: [], contatos: [], leads: [], aba: "leads", erro: "" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoje = () => new Date().toLocaleDateString("sv-SE");

function desenhar() {
  if (!estado.sessao) return telaLogin();
  app.innerHTML = `
    <header><img src="/logo-startrh.png" alt="StartRH">
      <span>${esc(estado.sessao.email)} ${estado.sessao.master ? "· master" : ""} &nbsp;<button class="sec" id="sair">Sair</button></span></header>
    <nav>${["leads", "empresas", "contatos"].map((a) =>
      `<button class="${estado.aba === a ? "ativo" : ""}" data-aba="${a}">${{ leads: "Leads", empresas: "Empresas", contatos: "Contatos" }[a]}</button>`).join("")}</nav>
    <main>${estado.aba === "leads" ? telaLeads() : estado.aba === "empresas" ? telaEmpresas() : telaContatos()}</main>`;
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
        ${esc(l.dono)} · ${esc(l.tipo)}${l.origem ? " · " + esc(l.origem) : ""}</div>`).join("")}</div>`;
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
    <p class="tag">Criado no estágio Novo. A cadência de 8 etapas será ligada na próxima fase.</p></div>
    <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;overflow-x:auto">${colunas}</div>`;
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
    await criar("leads", {
      nome: lead.nome || nomePadrao(empresa.nome, hoje()),
      empresaId: lead.empresaId, empresaNome: empresa.nome,
      contatoId: lead.contatoId, contatoNome: contato ? contato.nome : "",
      dono: lead.dono, tipo: lead.tipo, origem: lead.origem, etiqueta: lead.etiqueta,
      estagio: "Novo", status: "ativo", inscricao: hoje(),
    });
    estado.erro = "";
  });
}

// Carrega dados do Firestore depois do login. Começa vazio.
let pararOuvintes = [];
function iniciarDados() {
  pararOuvintes.forEach((f) => f());
  pararOuvintes = [
    ouvir("empresas", (l) => { estado.empresas = l; desenhar(); }, "nome"),
    ouvir("contatos", (l) => { estado.contatos = l; desenhar(); }, "nome"),
    ouvir("leads", (l) => { estado.leads = l; desenhar(); }),
  ];
}

observarSessao((sessao) => {
  estado.sessao = sessao;
  if (sessao) iniciarDados(); else { pararOuvintes.forEach((f) => f()); pararOuvintes = []; }
  desenhar();
}).catch((e) => { estado.erro = e.message; desenhar(); });
