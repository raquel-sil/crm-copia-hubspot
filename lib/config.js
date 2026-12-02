// Configuração pública do app, lida do ambiente em tempo de execução (sem prefixo VITE_).
// A configuração do app web do Firebase não é segredo: a segurança fica nas regras do Firestore e do Storage.
export function configPublica(fonte) {
  return {
    firebase: {
      apiKey: fonte.FIREBASE_API_KEY || "",
      authDomain: fonte.FIREBASE_AUTH_DOMAIN || "",
      projectId: fonte.FIREBASE_PROJECT_ID || "",
      storageBucket: fonte.FIREBASE_STORAGE_BUCKET || "",
      messagingSenderId: fonte.FIREBASE_MESSAGING_SENDER_ID || "",
      appId: fonte.FIREBASE_APP_ID || "",
    },
    allowedDomain: fonte.ALLOWED_DOMAIN || "startrh.io",
  };
}

export function configValida(cfg) {
  return Boolean(cfg.firebase.apiKey && cfg.firebase.authDomain && cfg.firebase.projectId && cfg.firebase.appId);
}
