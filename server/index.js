import http from 'node:http';
import { DATA_DIR, WEB_DIR, dropPrivileges } from './runtime.js';

dropPrivileges();
const { createApp } = await import('./app.js');

const app = createApp({ dataDir: DATA_DIR, webDir: WEB_DIR });
const port = Number(process.env.PORT || 8080);
const server = http.createServer(app.handler);
server.requestTimeout = 120000;
server.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`Infinity Book no ar na porta ${port}`));

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: process.env.TZ || 'America/Sao_Paulo' });
const runBackup = () => {
  try { if (app.backup(today())) console.log(`Cópia de segurança de ${today()} pronta`); } catch (error) { console.error('A cópia de segurança falhou:', error); }
};
setTimeout(runBackup, 5000).unref();
setInterval(runBackup, 3600e3).unref();

let closing = false;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    if (closing) return;
    closing = true;
    server.close(() => { app.close(); process.exit(0); });
    server.closeIdleConnections();
    setTimeout(() => { app.close(); process.exit(0); }, 4000).unref();
  });
}
