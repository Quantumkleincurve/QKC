// Build the public trading pilot separately so it does not replace the terminal.
// Preserve its /execution/ base path and independent output directory.
import {defineConfig} from 'vite';import {resolve} from 'node:path';export default defineConfig({root:resolve('execution-src'),base:'/execution/',publicDir:false,define:{global:'globalThis','process.env.NODE_ENV':'"production"'},build:{target:'esnext',outDir:resolve('dist/execution'),emptyOutDir:true}});
