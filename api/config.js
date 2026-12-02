import { configPublica, configValida } from "../lib/config.js";

// Vercel: GET /api/config devolve a configuração pública do app, lida das variáveis do ambiente.
export default function handler(req, res) {
  const cfg = configPublica(process.env);
  res.setHeader("Cache-Control", "no-store");
  if (!configValida(cfg)) {
    return res.status(500).json({ erro: "Configuração do sistema incompleta no servidor." });
  }
  return res.status(200).json(cfg);
}
