import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const electronExe = path.join(__dirname, '../node_modules/electron/dist/electron.exe');
const projectRoot = path.join(__dirname, '..');

// Strip ELECTRON_RUN_AS_NODE so Electron runs as the desktop GUI app
const cleanEnv = { ...process.env };
delete cleanEnv.ELECTRON_RUN_AS_NODE;

const child = spawn(electronExe, [projectRoot], {
  env: cleanEnv,
  stdio: 'inherit',
  windowsHide: false,
});

child.on('close', (code) => {
  process.exit(code ?? 0);
});
