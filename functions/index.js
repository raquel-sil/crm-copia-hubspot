const { beforeUserSignedIn, HttpsError } = require("firebase-functions/v2/identity");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const { DOMINIO, DIAS_SEM_CONTATO, FUSO } = require("./config");

admin.initializeApp();
const db = admin.firestore();
const UNIPILE_API_KEY = defineSecret("UNIPILE_API_KEY");

// 1) Login: só contas do domínio com e-mail verificado.
exports.restringirDominio = beforeUserSignedIn((event) => {
  const { email, emailVerified } = event.data;
  if (!email || !email.toLowerCase().endsWith("@" + DOMINIO) || !emailVerified) {
    throw new HttpsError("permission-denied", `Acesso restrito a contas @${DOMINIO}.`);
  }
});

const hojeIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: FUSO });
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// 2) Alerta mensal de CS: todo dia às 8h (horário de Brasília) verifica clientes sem contato há 30+ dias.
//    Gera um e-mail por ciclo: só volta a alertar depois de um novo contato.
exports.alertaContatosCS = onSchedule({ schedule: "0 8 * * *", timeZone: FUSO }, async () => {
  const hoje = hojeIso();
  const snap = await db.collection("clientes").get();
  const lote = db.batch();
  let gerados = 0;
  for (const doc of snap.docs) {
    const c = doc.data();
    const ref = c.ultimoContato || c.inicio;
    if (!ref || diasEntre(ref, hoje) < DIAS_SEM_CONTATO || c.alertaRef === ref) continue;
    const dias = diasEntre(ref, hoje);
    const emailRef = db.collection("emails").doc();
    lote.set(emailRef, {
      clienteId: doc.id, clienteNome: c.nome || "", para: c.responsavelEmail || "",
      assunto: `${c.nome || "Cliente"}: ${dias} dias sem contato`,
      corpo: `Olá ${c.responsavel || ""}, o cliente ${c.nome || ""} está há ${dias} dias sem contato registrado. Registre um contato ou atualize o acompanhamento no CRM.`,
      data: hoje, status: "pendente_envio", criadoEm: admin.firestore.FieldValue.serverTimestamp(),
    });
    lote.update(doc.ref, {
      alertaRef: ref,
      historico: admin.firestore.FieldValue.arrayUnion({ data: hoje, tipo: "e-mail automático", texto: `Alerta para ${c.responsavel || "CS"}: ${dias} dias sem contato` }),
    });
    gerados++;
  }
  if (gerados) await lote.commit();
  console.log(`Alertas de CS gerados: ${gerados}`);
});

// 3) Envio real pela Unipile: acionado para cada e-mail criado como pendente.
//    AINDA NÃO ATIVO: falta confirmar o endpoint de envio e o ID da conta conectada na Unipile.
exports.enviarEmailUnipile = onDocumentCreated({ document: "emails/{id}", secrets: [UNIPILE_API_KEY] }, async (event) => {
  const ref = event.data.ref;
  const email = event.data.data();
  if (email.status !== "pendente_envio") return;
  await ref.update({ status: "erro", erro: "Integração Unipile ainda não configurada (conta e endpoint)." });
});
