import { q, insert, update, uid } from './db.js';

/** Encontra (por telefone/e-mail) ou cria o cliente no CRM do profissional. */
export function upsertCustomer(professionalId, { name, phone, email, userId }) {
  const found = q.get(
    'SELECT id FROM customers WHERE professional_id = ? AND ((phone IS NOT NULL AND phone = ?) OR (email IS NOT NULL AND email = ?)) LIMIT 1',
    professionalId, phone || '', email || '',
  );
  if (found) {
    update('customers', found.id, { user_id: userId || undefined, updated_at: new Date().toISOString() });
    return found.id;
  }
  const id = uid();
  insert('customers', { id, professional_id: professionalId, user_id: userId ?? null, name, phone, email });
  return id;
}

export function recomputeRating(professionalId) {
  const r = q.get("SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE professional_id = ? AND status <> 'removed'", professionalId);
  q.run('UPDATE professionals SET rating_avg = ?, rating_count = ? WHERE id = ?', Math.round((r.avg || 0) * 10) / 10, r.n, professionalId);
}
