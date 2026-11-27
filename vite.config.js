import { defineConfig, loadEnv } from 'vite';
import { prepareWebFonts } from './scripts/prepare-web-fonts.mjs';
import { createAiMiddleware } from './server/ai.mjs';
import { createWorkspaceMiddleware } from './server/workspace.mjs';

prepareWebFonts();

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [{ name: 'lapiscv-local-api', configureServer(server) { server.middlewares.use(createWorkspaceMiddleware()); server.middlewares.use(createAiMiddleware({ env: { ...process.env, ...loadEnv(mode, process.cwd(), 'AI_') } })); }, configurePreviewServer(server) { server.middlewares.use(createWorkspaceMiddleware()); server.middlewares.use(createAiMiddleware({ env: { ...process.env, ...loadEnv(mode, process.cwd(), 'AI_') } })); } }],
  server: { port: 5173, fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.local/**', '**/.npm-cache/**'] } },
  preview: { port: 4173 },
  build: { outDir: 'dist', assetsInlineLimit: 0 },
}));
