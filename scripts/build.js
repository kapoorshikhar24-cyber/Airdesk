import esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function build() {
  console.log('[AirDesk Build] Compiling Main and Preload scripts...');

  // Build main process
  await esbuild.build({
    entryPoints: [path.join(__dirname, '../src/main/index.ts')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    outfile: path.join(__dirname, '../dist/main/index.cjs'),
    external: ['electron', 'ws', 'dgram'],
    format: 'cjs',
    sourcemap: true,
  });

  // Build preload script
  await esbuild.build({
    entryPoints: [path.join(__dirname, '../src/preload/index.ts')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    outfile: path.join(__dirname, '../dist/preload/index.cjs'),
    external: ['electron'],
    format: 'cjs',
    sourcemap: true,
  });

  console.log('[AirDesk Build] Main & Preload compilation completed successfully.');
}

build().catch((err) => {
  console.error('[AirDesk Build] Error during compilation:', err);
  process.exit(1);
});
