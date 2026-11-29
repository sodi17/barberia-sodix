import ngrok from '@ngrok/ngrok';
import fs from 'node:fs';
import path from 'node:path';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env.exposed'));
loadEnvFile(path.resolve(process.cwd(), '.env'));

const authtoken = process.env.NGROK_AUTHTOKEN;
const domain = 'struggle-tidings-counting.ngrok-free.dev';

async function start() {
  console.log('Iniciando túnel de Ngrok en el puerto 5173...');
  const listener = await ngrok.forward({
    addr: 5173,
    authtoken: authtoken,
    domain: domain,
  });

  console.log(`\nTúnel de Ngrok activo en: ${listener.url()}`);
  console.log(`Callback de Google: ${listener.url()}/api/auth/google/callback`);
  console.log('Manteniendo túnel en ejecución continua (Presiona Ctrl+C para finalizar).\n');

  // Mantener el event loop activo hasta recibir señal de salida
  const keepAlive = setInterval(() => {}, 60000);
  if (process.stdin.setRawMode) {
    process.stdin.resume();
  }

  const cleanup = async () => {
    clearInterval(keepAlive);
    console.log('\nCerrando túnel de Ngrok...');
    try {
      await listener.close();
    } catch {}
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

start().catch((err) => {
  console.error('Error al iniciar el túnel de Ngrok:', err?.message || err);
  process.exit(1);
});
