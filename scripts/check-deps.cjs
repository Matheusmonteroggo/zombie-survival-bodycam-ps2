'use strict';

// Garante que "npm start" funcione em uma cópia limpa do projeto.
// Se as dependências não estiverem instaladas, roda "npm install" uma vez
// em vez de falhar com "Cannot find module 'express'".

const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const REQUIRED = ['express', 'socket.io', 'three', 'cannon-es'];

function missingDependencies() {
  return REQUIRED.filter((name) => {
    try {
      require.resolve(name, { paths: [ROOT] });
      return false;
    } catch {
      return true;
    }
  });
}

const missing = missingDependencies();
if (missing.length === 0) {
  process.exit(0);
}

console.error(`[npm start] Dependências ausentes: ${missing.join(', ')}`);
console.error('[npm start] Instalando dependências com "npm install"...');

// npm_execpath existe quando o script roda via npm, então chamamos o próprio
// npm com o node atual. Isso evita problemas de shell no Windows.
const npmCli = process.env.npm_execpath;
const command = npmCli ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm';
const args = npmCli
  ? [npmCli, 'install', '--no-audit', '--no-fund']
  : ['install', '--no-audit', '--no-fund'];

// O npm repassa sua configuração por variáveis npm_config_* aos scripts.
// Algumas delas (ex.: allow-scripts no npm 12) fazem o "npm install" aninhado
// falhar, então removemos apenas as que quebram a instalação.
const env = { ...process.env };
for (const key of Object.keys(env)) {
  if (key.toLowerCase() === 'npm_config_allow_scripts') {
    delete env[key];
  }
}

const install = spawnSync(command, args, {
  cwd: ROOT,
  env,
  stdio: 'inherit'
});

if (install.error || install.status !== 0) {
  console.error('');
  console.error('[npm start] Não foi possível instalar as dependências automaticamente.');
  console.error('[npm start] Verifique sua conexão e rode "npm install" manualmente.');
  process.exit(install.status || 1);
}

const stillMissing = missingDependencies();
if (stillMissing.length > 0) {
  console.error(`[npm start] Ainda faltam: ${stillMissing.join(', ')}`);
  process.exit(1);
}

console.error('[npm start] Dependências instaladas.');
