import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Load .env so the key is available to the dev-server proxy (never sent to browser)
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react()],

    server: {
      proxy: {
        // In dev, /api/chat is forwarded to Anthropic with the key injected server-side
        "/api/chat": {
          target: "https://api.anthropic.com",
          changeOrigin: true,
          rewrite: () => "/v1/messages",
          configure: (proxy) => {
            proxy.on("proxyReq", (proxyReq) => {
              const key = env.ANTHROPIC_API_KEY || "";
              proxyReq.setHeader("x-api-key", key);
              proxyReq.setHeader("anthropic-version", "2023-06-01");
              // Remove the browser origin so Anthropic doesn't reject it
              proxyReq.removeHeader("origin");
              proxyReq.removeHeader("referer");
            });
          },
        },
      },
    },

    build: {
      rollupOptions: { external: [] },
    },

    optimizeDeps: {
      include: ["react", "react-dom"],
    },
  };
});
