import { defineConfig, loadEnv } from "vite";
import { configPublica, configValida } from "./lib/config.js";

// Em desenvolvimento, /api/config é servido pelo próprio Vite, lendo o .env local (sem prefixo VITE_).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    build: { outDir: "dist", sourcemap: false },
    plugins: [{
      name: "api-config-dev",
      configureServer(server) {
        server.middlewares.use("/api/config", (req, res) => {
          const cfg = configPublica({ ...env, ...process.env });
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          if (!configValida(cfg)) { res.statusCode = 500; return res.end(JSON.stringify({ erro: "Configuração incompleta." })); }
          res.end(JSON.stringify(cfg));
        });
      },
    }],
  };
});
