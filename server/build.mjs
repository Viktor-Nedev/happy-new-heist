// node server/build.mjs: packs the ranking function with the game's rules and all daily maps into one file for Supabase.
import { build } from 'vite';
await build({ configFile: false, publicDir: false, logLevel: 'warn', build: { ssr: 'server/heist.js', outDir: 'supabase/functions/heist', emptyOutDir: false, minify: false, target: 'es2022', rollupOptions: { output: { entryFileNames: 'index.js', format: 'es' } } } });
