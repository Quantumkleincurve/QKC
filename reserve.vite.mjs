// Bundle the reserve lab independently with ES module workers for local proving.
// Keep /reserve/ assets separate from the public trading engine.
import {defineConfig} from 'vite';import {resolve} from 'node:path';export default defineConfig({root:resolve('reserve-src'),base:'/reserve/',publicDir:false,build:{target:'esnext',outDir:resolve('dist/reserve'),emptyOutDir:true},worker:{format:'es'}});
