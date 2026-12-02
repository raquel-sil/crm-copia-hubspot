// Importa empresas e contatos do HubSpot para o Firestore.
// Uso:
//   node scripts/importar-hubspot.js --dry-run     (só conta e valida, não grava)
//   node scripts/importar-hubspot.js               (grava de verdade)
// Requer credencial de administrador: GOOGLE_APPLICATION_CREDENTIALS=caminho/da/chave.json
// Os IDs do HubSpot viram os IDs dos documentos, então rodar de novo não duplica nada.
const fs = require("fs");
const path = require("path");

const DRY = process.argv.includes("--dry-run");
const PASTA = path.join(__dirname, "dados-hubspot");
const LOTE = 400;

function lerCsv(arquivo) {
  const texto = fs.readFileSync(path.join(PASTA, arquivo), "utf8").replace(/^\uFEFF/, "");
  const linhas = [];
  let campo = "", linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { linha.push(campo); campo = ""; }
    else if (c === "\n") { linha.push(campo); linhas.push(linha); linha = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cab, ...dados] = linhas;
  return dados.map(l => Object.fromEntries(cab.map((k, j) => [k, (l[j] || "").trim()])));
}

function validarContato(c, empresasIds) {
  if (!c.nome) return "nome vazio";
  if (!empresasIds.has(c.empresaHubspotId)) return "empresa não importada";
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return "e-mail inválido";
  return null;
}

async function main() {
  const empresas = lerCsv("1-empresas.csv");
  const contatos = lerCsv("2-contatos.csv");
  const empresasIds = new Set(empresas.map(e => e.hubspotId));
  const erros = contatos.map(c => [c.hubspotId, validarContato({ ...c, empresaHubspotId: c.empresaHubspotId }, empresasIds)]).filter(x => x[1]);
  console.log(`Empresas: ${empresas.length} · Contatos: ${contatos.length} · Com erro: ${erros.length}`);
  if (erros.length) console.log("Primeiros erros:", erros.slice(0, 10));
  if (DRY) { console.log("Modo --dry-run: nada foi gravado."); return; }

  const admin = require("firebase-admin");
  admin.initializeApp();
  const db = admin.firestore();
  const agora = admin.firestore.FieldValue.serverTimestamp();

  async function gravar(colecao, itens, montar) {
    let feitos = 0;
    for (let i = 0; i < itens.length; i += LOTE) {
      const lote = db.batch();
      for (const item of itens.slice(i, i + LOTE)) {
        lote.set(db.collection(colecao).doc(item.hubspotId), montar(item), { merge: true });
      }
      await lote.commit();
      feitos += Math.min(LOTE, itens.length - i);
      console.log(`${colecao}: ${feitos}/${itens.length}`);
    }
  }

  await gravar("empresas", empresas, e => ({ nome: e.nome, dominio: "", hubspotId: e.hubspotId, criadoEm: agora }));
  const validos = contatos.filter(c => !validarContato({ ...c }, empresasIds));
  await gravar("contatos", validos, c => ({
    nome: c.nome, email: (c.email || "").toLowerCase(), telefone: c.telefone || "",
    empresaId: c.empresaHubspotId, dono: c.dono || "", donoHubspot: c.donoHubspot || "",
    statusLeadHubspot: c.statusLeadHubspot || "", hubspotId: c.hubspotId,
    alerta: c.alerta || "", criadoEm: agora,
  }));
  console.log("Importação concluída.");
}

main().catch(e => { console.error(e); process.exit(1); });
