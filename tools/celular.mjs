// Installs the Controller+ SDK files that src/phones.js needs: npm run celular
// One fixed commit, only the files listed in celular.sha256, and nothing is written unless every hash matches.
//   npm run celular -- --desde <folder>   takes the files from a copy of the SDK, without internet
//   npm run celular -- --quitar           uninstalls them
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const VERSION = '0.34.7';
const COMMIT = '187c96002d2d372bbda6820a3cc6f713dfbbb21f';
const SOURCE = `https://raw.githubusercontent.com/controller-plus/sdk/${COMMIT}/`;
const target = resolve(import.meta.dirname, '../vendor/controller-plus');

const [option, folder] = process.argv.slice(2);
if (option && option !== '--quitar' && !(option === '--desde' && folder)) {
  console.error('Uso: npm run celular [-- --desde <carpeta> | -- --quitar]');
  process.exit(2);
}
if (option === '--quitar') {
  await rm(target, { recursive: true, force: true });
  console.log('Listo: el SDK de Controller+ ya no está en vendor/controller-plus.');
  process.exit();
}

const list = (await readFile(join(import.meta.dirname, 'celular.sha256'), 'utf8')).trim().split('\n').map(line => line.split(/\s+/));
const right = (body, hash) => createHash('sha256').update(body).digest('hex') === hash;

async function get(path) {
  if (folder) return readFile(resolve(folder, path));
  const answer = await fetch(SOURCE + path);
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  return Buffer.from(await answer.arrayBuffer());
}

const have = await Promise.all(list.map(([hash, path]) => readFile(join(target, path)).then(body => right(body, hash), () => false)));
if (have.every(Boolean)) {
  console.log(`Controller+ SDK ${VERSION}: ya estaba instalado y los ${list.length} archivos coinciden.`);
  process.exit();
}

const problems = [];
const files = await Promise.all(list.map(async ([hash, path]) => {
  try {
    const body = await get(path);
    if (!right(body, hash)) problems.push(`${path}: no coincide con celular.sha256`);
    return [path, body];
  } catch (error) { problems.push(`${path}: ${error.cause?.code ?? error.message}`); return null; }
}));
if (problems.length) {
  console.error(`No se instaló nada.\n${problems.join('\n')}`);
  process.exit(1);
}
const fresh = `${target}.new`;
await rm(fresh, { recursive: true, force: true });
for (const [path, body] of files) {
  await mkdir(dirname(join(fresh, path)), { recursive: true });
  await writeFile(join(fresh, path), body);
}
await rm(target, { recursive: true, force: true });
await rename(fresh, target);
console.log(`Controller+ SDK ${VERSION}: ${list.length} archivos verificados en vendor/controller-plus. Recargá el juego y entrá a CELULAR COMO JOYSTICK.`);
