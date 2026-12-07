import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';

const here = dirname(fileURLToPath(import.meta.url));

mkdirSync(dirname(config.dbPath), { recursive: true });
export const db = new DatabaseSync(config.dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
// Versão do esquema. Ao mudar a estrutura de forma incompatível, incremente e adicione a migração abaixo.
const SCHEMA_VERSION = 2;
const hasUsers = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get();
const current = db.prepare('PRAGMA user_version').get().user_version;
if (hasUsers && current < SCHEMA_VERSION) {
  const hasRegionCol = db.prepare("SELECT 1 FROM pragma_table_info('cities') WHERE name='region_id'").get();
  if (!hasRegionCol) {
    throw new Error('Banco de dados no formato antigo (antes das multi-regiões). Em desenvolvimento rode: npm run db:reset');
  }
}
db.exec(readFileSync(join(here, 'schema.sql'), 'utf8'));
db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);

const cache = new Map();
function stmt(sql) {
  let s = cache.get(sql);
  if (!s) { s = db.prepare(sql); cache.set(sql, s); }
  return s;
}

const clean = (row) => (row ? { ...row } : undefined);

export const q = {
  get: (sql, ...params) => clean(stmt(sql).get(...params)),
  all: (sql, ...params) => stmt(sql).all(...params).map(clean),
  run: (sql, ...params) => stmt(sql).run(...params),
};

let depth = 0;
/** Transação síncrona; chamadas aninhadas viram SAVEPOINTs. */
export function tx(fn) {
  const sp = `sp${depth}`;
  db.exec(depth === 0 ? 'BEGIN' : `SAVEPOINT ${sp}`);
  depth++;
  try {
    const r = fn();
    depth--;
    db.exec(depth === 0 ? 'COMMIT' : `RELEASE ${sp}`);
    return r;
  } catch (e) {
    depth--;
    db.exec(depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${sp}; RELEASE ${sp}`);
    throw e;
  }
}

export const uid = () => randomUUID();

/** Insert a row from an object. */
export function insert(table, data) {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  const sql = `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
  return q.run(sql, ...keys.map((k) => normalize(data[k])));
}

/** Update a row by id with only the defined fields of `data`. */
export function update(table, id, data, idCol = 'id') {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  if (!keys.length) return;
  const sql = `UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE ${idCol} = ?`;
  return q.run(sql, ...keys.map((k) => normalize(data[k])), id);
}

function normalize(v) {
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v !== null && typeof v === 'object') return JSON.stringify(v);
  return v;
}

export function getSetting(key, fallback = null) {
  const row = q.get('SELECT value FROM settings WHERE key = ?', key);
  return row ? JSON.parse(row.value) : fallback;
}
export function setSetting(key, value) {
  q.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
}

export function audit(actor, action, entity, entityId, meta) {
  q.run(
    'INSERT INTO audit_logs (actor_id, actor_name, action, entity, entity_id, meta) VALUES (?,?,?,?,?,?)',
    actor?.id ?? null, actor?.name ?? 'sistema', action, entity ?? null, entityId ?? null, meta ? JSON.stringify(meta) : null,
  );
}

export function slugify(s) {
  return String(s)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    .slice(0, 60) || 'perfil';
}

export function uniqueSlug(table, base) {
  let slug = slugify(base);
  let i = 1;
  while (q.get(`SELECT 1 AS x FROM ${table} WHERE slug = ?`, slug)) slug = `${slugify(base)}-${++i}`;
  return slug;
}
