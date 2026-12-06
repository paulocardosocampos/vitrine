import { Router } from 'express';
import { q } from '../db.js';
import { h, fail, requireAuth } from '../http.js';

const r = Router();
r.use(requireAuth);

r.get('/favorites', (req, res) => {
  res.json(q.all(`SELECT p.id, p.slug, p.display_name, p.headline, p.avatar_url, p.cover_url, p.rating_avg, p.rating_count, p.verified,
      c.name AS category, n.name AS neighborhood
    FROM favorites f JOIN professionals p ON p.id = f.professional_id
    LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id
    WHERE f.user_id = ? AND p.status = 'active' ORDER BY f.created_at DESC`, req.user.id));
});

r.put('/favorites/:profId', h((req, res) => {
  if (!q.get("SELECT 1 AS x FROM professionals WHERE id = ? AND status = 'active'", req.params.profId)) fail(404, 'Profissional não encontrado.');
  q.run('INSERT OR IGNORE INTO favorites (user_id, professional_id) VALUES (?, ?)', req.user.id, req.params.profId);
  res.json({ favorite: true });
}));

r.delete('/favorites/:profId', (req, res) => {
  q.run('DELETE FROM favorites WHERE user_id = ? AND professional_id = ?', req.user.id, req.params.profId);
  res.json({ favorite: false });
});

r.get('/requests', (req, res) => {
  res.json(q.all(`SELECT l.id, l.status, l.message, l.desired_date, l.created_at, s.name AS service,
      p.display_name, p.slug, p.avatar_url, p.whatsapp
    FROM leads l JOIN professionals p ON p.id = l.professional_id LEFT JOIN services s ON s.id = l.service_id
    WHERE l.client_user_id = ? ORDER BY l.created_at DESC`, req.user.id));
});

r.get('/appointments', (req, res) => {
  res.json(q.all(`SELECT a.id, a.title, a.starts_at, a.ends_at, a.status, a.location, p.display_name, p.slug, p.whatsapp
    FROM appointments a JOIN customers c ON c.id = a.customer_id JOIN professionals p ON p.id = a.professional_id
    WHERE c.user_id = ? ORDER BY a.starts_at DESC`, req.user.id));
});

r.get('/reviews', (req, res) => {
  res.json(q.all(`SELECT r.id, r.rating, r.comment, r.reply, r.status, r.created_at, p.display_name, p.slug
    FROM reviews r JOIN professionals p ON p.id = r.professional_id WHERE r.client_user_id = ? ORDER BY r.created_at DESC`, req.user.id));
});

/** LGPD: portabilidade — exporta os dados do usuário. */
r.get('/export', (req, res) => {
  const data = {
    user: q.get('SELECT id, name, email, role, phone, created_at FROM users WHERE id = ?', req.user.id),
    favorites: q.all('SELECT professional_id, created_at FROM favorites WHERE user_id = ?', req.user.id),
    requests: q.all('SELECT * FROM leads WHERE client_user_id = ?', req.user.id),
    reviews: q.all('SELECT * FROM reviews WHERE client_user_id = ?', req.user.id),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="meus-dados.json"');
  res.json(data);
});

export default r;
