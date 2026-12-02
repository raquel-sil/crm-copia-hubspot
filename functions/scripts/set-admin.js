// Uso: node scripts/set-admin.js <UID> — concede a conta master (claim "master").
const admin = require("firebase-admin");
admin.initializeApp();
const uid = process.argv[2];
if (!uid) { console.error("Informe o UID do usuário."); process.exit(1); }
admin.auth().setCustomUserClaims(uid, { master: true })
  .then(() => console.log(`Master definido para ${uid}. O usuário precisa sair e entrar de novo.`))
  .catch((e) => { console.error(e); process.exit(1); });
