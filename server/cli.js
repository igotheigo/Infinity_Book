// Uso, dentro do servidor:
//   docker compose exec infinity-book node server/cli.js contas
//   docker compose exec infinity-book node server/cli.js nova-senha <usuario>
import { DATA_DIR, dropPrivileges } from './runtime.js';

dropPrivileges();
const { SystemDb } = await import('./db.js');
const { hashPassword, provisionalPassword } = await import('./auth.js');

const [command, username] = process.argv.slice(2);
const system = new SystemDb(DATA_DIR);
if (command === 'contas') {
  for (const u of system.users()) console.log(`${u.username}  (${u.name})${u.is_admin ? '  administra' : ''}`);
} else if (command === 'nova-senha' && username) {
  const user = system.userByName(username);
  if (!user) { console.error(`Conta "${username}" não existe.`); process.exitCode = 1; }
  else {
    const password = provisionalPassword();
    system.updateUser(user.id, { pass: await hashPassword(password), must_change: 1 });
    system.dropSessions(user.id);
    console.log(`Senha provisória de ${user.username}: ${password}\nO painel pede uma senha nova na primeira entrada.`);
  }
} else {
  console.log('Comandos: contas | nova-senha <usuario>');
}
system.close();
