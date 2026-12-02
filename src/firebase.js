import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// A configuração vem de /api/config (variáveis do servidor, sem VITE_).
// Os exports são "let" para que os outros módulos enxerguem os valores depois de iniciarFirebase().
export let auth, db, storage;
export let DOMINIO_PERMITIDO = "startrh.io";

let pronto;
export function iniciarFirebase() {
  if (!pronto) {
    pronto = (async () => {
      const resposta = await fetch("/api/config", { cache: "no-store" });
      if (!resposta.ok) throw new Error("Sistema sem configuração. Avise o administrador.");
      const cfg = await resposta.json();
      DOMINIO_PERMITIDO = cfg.allowedDomain || "startrh.io";
      const app = initializeApp(cfg.firebase);
      auth = getAuth(app);
      db = getFirestore(app);
      storage = getStorage(app);
    })();
  }
  return pronto;
}
