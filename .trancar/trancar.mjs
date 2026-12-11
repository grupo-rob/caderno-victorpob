#!/usr/bin/env node
// Tranca as páginas do caderno com senha (AES-256-GCM, chave PBKDF2-SHA256).
// Funciona como filtro do git: no disco a página fica aberta e editável;
// no repo (e no GitHub Pages) vai só a versão cifrada atrás da tela de senha.
// A senha NÃO fica no repo: fica no .git/config local (caderno.senha).
//
// Instalar numa máquina (uma vez por clone):
//   node .trancar/trancar.mjs instalar <senha>
// Depois disso é só usar o git normalmente (add/commit/push).
import { createCipheriv, createDecipheriv, createHmac, createHash, pbkdf2Sync } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SALT = 'zucEmwiG4NXD7q5g4jUaGQ==';
const ITER = 310000;
const MARCA_HTML = '<!-- caderno-trancado v1 -->';
const MARCA_DADO = 'CADERNO-TRANCADO1:';
const AQUI = path.dirname(fileURLToPath(import.meta.url));

const [, , modo, arg] = process.argv;

function senha() {
  const pw = process.env.CADERNO_PW || (() => {
    try { return execFileSync('git', ['config', '--get', 'caderno.senha'], { encoding: 'utf8' }).trim(); } catch { return ''; }
  })();
  if (!pw) { console.error('trancar: senha não configurada (git config caderno.senha)'); process.exit(1); }
  return pw;
}
let _k;
const chave = () => _k || (_k = pbkdf2Sync(senha(), Buffer.from(SALT, 'base64'), ITER, 32, 'sha256'));

function cifrar(buf) {
  const k = chave();
  // IV determinístico (mesmo conteúdo = mesmo resultado), para o git não ver mudança falsa
  const iv = createHmac('sha256', createHash('sha256').update('iv').update(k).digest()).update(buf).digest().subarray(0, 12);
  const c = createCipheriv('aes-256-gcm', k, iv);
  return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]);
}
function decifrar(buf) {
  const iv = buf.subarray(0, 12), tag = buf.subarray(buf.length - 16), ct = buf.subarray(12, buf.length - 16);
  const d = createDecipheriv('aes-256-gcm', chave(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]);
}

const ehHtml = p => /\.html?$/i.test(p || '');
const trancado = s => s.startsWith(MARCA_HTML) || s.startsWith(MARCA_DADO);

function trancar(buf, p) {
  const s = buf.toString('utf8');
  if (trancado(s)) return buf;
  const ct = cifrar(buf).toString('base64');
  if (!ehHtml(p)) return Buffer.from(MARCA_DADO + ct + '\n');
  const w = fs.readFileSync(path.join(AQUI, 'tela-senha.html'), 'utf8');
  return Buffer.from(MARCA_HTML + '\n' + w.replace('__SALT__', SALT).replace('__ITER__', String(ITER)).replace('__PAYLOAD__', ct));
}
function abrir(buf) {
  const s = buf.toString('utf8');
  if (s.startsWith(MARCA_DADO)) return decifrar(Buffer.from(s.slice(MARCA_DADO.length).trim(), 'base64'));
  if (s.startsWith(MARCA_HTML)) return decifrar(Buffer.from(s.match(/PAYLOAD='([A-Za-z0-9+/=]+)'/)[1], 'base64'));
  return buf;
}

const lerStdin = () => { const b = []; let n; const t = Buffer.alloc(65536); try { while ((n = fs.readSync(0, t, 0, t.length, null)) > 0) b.push(Buffer.from(t.subarray(0, n))); } catch (e) { if (e.code !== 'EOF') throw e; } return Buffer.concat(b); };

if (modo === 'clean') process.stdout.write(trancar(lerStdin(), arg));
else if (modo === 'smudge') process.stdout.write(abrir(lerStdin()));
else if (modo === 'ver') process.stdout.write(abrir(fs.readFileSync(arg)));
else if (modo === 'instalar') {
  if (!arg) { console.error('uso: node .trancar/trancar.mjs instalar <senha>'); process.exit(1); }
  const g = (...a) => execFileSync('git', a, { stdio: 'inherit' });
  const js = '.trancar/trancar.mjs';
  g('config', 'caderno.senha', arg);
  g('config', 'filter.trancar.clean', `node ${js} clean %f`);
  g('config', 'filter.trancar.smudge', `node ${js} smudge %f`);
  g('config', 'filter.trancar.required', 'true');
  g('config', 'diff.trancar.textconv', `node ${js} ver`);
  console.log('ok: filtro instalado neste clone. Páginas no disco ficam abertas; o que sobe vai cifrado.');
} else {
  console.error('modos: clean | smudge | ver <arquivo> | instalar <senha>');
  process.exit(1);
}
