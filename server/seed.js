// Popula o banco com dados iniciais (planos, categorias, localidades) e, opcionalmente, dados de demonstração.
// Uso: node server/seed.js            -> estrutura + demo
//      node server/seed.js --no-demo  -> apenas estrutura + usuário master
import bcrypt from 'bcryptjs';
import { q, insert, uid, slugify, tx, setSetting } from './db.js';
import { activateSubscription } from './billing.js';
import { recomputeRating, upsertCustomer } from './domain.js';

const withDemo = !process.argv.includes('--no-demo');
const hash = (p) => bcrypt.hashSync(p, 11);

// ----------------- Planos -----------------
const plans = [
  {
    code: 'free', name: 'Grátis', tagline: 'Comece a ser encontrado', price_monthly_cents: 0, price_yearly_cents: 0, trial_days: 0, sort: 0,
    features: { maxServices: 5, maxPhotos: 3, maxServiceCities: 1, agenda: false, crm: false, receipts: false, paymentLinks: false, reports: false, featured: false, verifiedBadge: false },
  },
  {
    code: 'pro', name: 'Profissional', tagline: 'Vitrine + ferramentas de gestão', price_monthly_cents: 3990, price_yearly_cents: 39900, trial_days: 14, highlight: 1, sort: 1,
    features: { maxServices: 30, maxPhotos: 20, maxServiceCities: 5, agenda: true, crm: true, receipts: true, paymentLinks: true, reports: true, featured: false, verifiedBadge: false },
  },
  {
    code: 'premium', name: 'Premium', tagline: 'Destaque máximo na busca', price_monthly_cents: 6990, price_yearly_cents: 69900, trial_days: 7, sort: 2,
    features: { maxServices: 100, maxPhotos: 50, maxServiceCities: 99, agenda: true, crm: true, receipts: true, paymentLinks: true, reports: true, featured: true, verifiedBadge: true },
  },
];

const categories = [
  ['Manicures e pedicures', 'sparkles'], ['Cabeleireiros', 'scissors'], ['Sobrancelhas e cílios', 'eye'], ['Trancistas', 'waves'],
  ['Barbeiros', 'scissors'], ['Maquiadores', 'palette'], ['Confeitaria e doces', 'cake'], ['Marmitas e refeições', 'utensils'],
  ['Buffet e churrasco', 'chef-hat'], ['Decoração de festas', 'party-popper'], ['Diaristas e passadeiras', 'home'],
  ['Babás', 'baby'], ['Cuidadores de idosos', 'heart-handshake'], ['Costureiras', 'shirt'], ['Eletricistas', 'zap'],
  ['Encanadores', 'droplets'], ['Pedreiros e reformas', 'hammer'], ['Pintores', 'paint-roller'], ['Jardinagem e poda', 'trees'],
  ['Técnicos de informática', 'laptop'], ['Design e social media', 'pen-tool'], ['Fotógrafos', 'camera'],
  ['Personal trainer', 'dumbbell'], ['Aulas particulares', 'graduation-cap'], ['Lavagem automotiva', 'car'], ['Pet: banho e tosa', 'dog'],
];

const neighborhoods = [
  ['Centro', -21.2089, -50.4328], ['Vila Mendonça', -21.2000, -50.4250], ['Planalto', -21.1900, -50.4100],
  ['Umuarama', -21.2300, -50.4400], ['Ipanema', -21.2050, -50.4400], ['Nova Iorque', -21.2200, -50.4200],
  ['Alvorada', -21.2150, -50.4500], ['Jardim Sumaré', -21.1960, -50.4480], ['Aviação', -21.2010, -50.4180],
  ['São João', -21.2230, -50.4290], ['Higienópolis', -21.2120, -50.4400], ['Concórdia', -21.2350, -50.4150],
  ['Jussara', -21.1850, -50.4330], ['Morada dos Nobres', -21.2280, -50.4560], ['Vila Estádio', -21.2050, -50.4300],
];

// ----------------- Regiões (um domínio por região) -----------------
// Região = mercado local: a cidade-sede + cidades vizinhas com economia integrada.
// [slug, nome, marca curta, UF, lat, lng, status, cidades: [nome, lat, lng, sede?]]
const regions = [
  ['aracatuba', 'Araçatuba e região', 'Araçatuba', 'SP', -21.2089, -50.4328, 'active', [
    ['Araçatuba', -21.2089, -50.4328, 1], ['Birigui', -21.2886, -50.3400], ['Guararapes', -21.2608, -50.6427], ['Coroados', -21.3522, -50.2858],
    ['Glicério', -21.3811, -50.2128], ['Bilac', -21.4033, -50.4747], ['Penápolis', -21.4196, -50.0773], ['Santo Antônio do Aracanguá', -20.9333, -50.4981]]],
  ['campinas', 'Campinas e região', 'Campinas', 'SP', -22.9056, -47.0608, 'soon', [
    ['Campinas', -22.9056, -47.0608, 1], ['Valinhos', -22.9707, -46.9958], ['Vinhedo', -23.0297, -46.9750], ['Sumaré', -22.8219, -47.2669],
    ['Hortolândia', -22.8583, -47.2200], ['Paulínia', -22.7611, -47.1542]]],
  ['bauru', 'Bauru, Jaú, Botucatu e região', 'Bauru', 'SP', -22.3246, -49.0871, 'soon', [
    ['Bauru', -22.3246, -49.0871, 1], ['Jaú', -22.2964, -48.5578], ['Botucatu', -22.8858, -48.4450], ['Lençóis Paulista', -22.5986, -48.8003],
    ['Pederneiras', -22.3519, -48.7750], ['Agudos', -22.4694, -48.9864], ['Piratininga', -22.4122, -49.1336]]],
  ['riopreto', 'São José do Rio Preto e região', 'Rio Preto', 'SP', -20.8113, -49.3758, 'soon', [
    ['São José do Rio Preto', -20.8113, -49.3758, 1], ['Mirassol', -20.8169, -49.5206], ['Bady Bassitt', -20.9183, -49.4453],
    ['Cedral', -20.9028, -49.2675], ['Guapiaçu', -20.7950, -49.2203]]],
  ['jundiai', 'Jundiaí e região', 'Jundiaí', 'SP', -23.1857, -46.8978, 'soon', [['Jundiaí', -23.1857, -46.8978, 1]]],
  ['sjcampos', 'São José dos Campos e região', 'São José dos Campos', 'SP', -23.1896, -45.8841, 'soon', [['São José dos Campos', -23.1896, -45.8841, 1]]],
  ['riodejaneiro', 'Rio de Janeiro', 'Rio de Janeiro', 'RJ', -22.9068, -43.1729, 'soon', [['Rio de Janeiro', -22.9068, -43.1729, 1]]],
  ['ribeirao', 'Ribeirão Preto e região', 'Ribeirão Preto', 'SP', -21.1704, -47.8103, 'soon', [['Ribeirão Preto', -21.1704, -47.8103, 1]]],
  ['limeira', 'Limeira e região', 'Limeira', 'SP', -22.5642, -47.4017, 'soon', [['Limeira', -22.5642, -47.4017, 1]]],
  ['sanca', 'São Carlos, Araraquara e região', 'São Carlos', 'SP', -22.0175, -47.8909, 'soon', [
    ['São Carlos', -22.0175, -47.8909, 1], ['Araraquara', -21.7845, -48.1780], ['Ibaté', -21.9547, -47.9967], ['Américo Brasiliense', -21.7286, -48.1036]]],
  ['franca', 'Franca e região', 'Franca', 'SP', -20.5386, -47.4008, 'soon', [['Franca', -20.5386, -47.4008, 1]]],
  ['capital', 'São Paulo (capital)', 'Capital', 'SP', -23.5505, -46.6333, 'soon', [['São Paulo', -23.5505, -46.6333, 1]]],
  ['goiania', 'Goiânia e região', 'Goiânia', 'GO', -16.6869, -49.2648, 'soon', [['Goiânia', -16.6869, -49.2648, 1]]],
  ['belohorizonte', 'Belo Horizonte e região', 'Belo Horizonte', 'MG', -19.9167, -43.9345, 'soon', [['Belo Horizonte', -19.9167, -43.9345, 1]]],
];

tx(() => {
  for (const [slug, name, short, uf, lat, lng, status, cities] of regions) {
    const domain = `vitrine${slug}.com.br`;
    q.run(`INSERT INTO regions (slug, name, short_name, state, status, lat, lng, primary_domain) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(slug) DO NOTHING`, slug, name, short, uf, status, lat, lng, domain);
    const regionId = q.get('SELECT id FROM regions WHERE slug = ?', slug).id;
    for (const d of [domain, `www.${domain}`]) q.run('INSERT OR IGNORE INTO region_domains (domain, region_id) VALUES (?, ?)', d, regionId);
    for (const [cName, cLat, cLng, hub] of cities) {
      q.run(`INSERT INTO cities (region_id, name, state, slug, lat, lng, is_hub) VALUES (?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING`,
        regionId, cName, uf, slugify(`${cName}-${uf}`), cLat, cLng, hub ? 1 : 0);
    }
  }
  setSetting('default_region', 'aracatuba');
  for (const p of plans) {
    q.run(`INSERT INTO plans (code, name, tagline, price_monthly_cents, price_yearly_cents, trial_days, features, highlight, sort)
      VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING`,
      p.code, p.name, p.tagline, p.price_monthly_cents, p.price_yearly_cents, p.trial_days, JSON.stringify(p.features), p.highlight || 0, p.sort);
  }
  categories.forEach(([name, icon], i) =>
    q.run('INSERT INTO categories (name, slug, icon, sort) VALUES (?,?,?,?) ON CONFLICT(slug) DO NOTHING', name, slugify(name), icon, i));
  const city = q.get("SELECT id FROM cities WHERE slug = 'aracatuba-sp'");
  for (const [n, lat, lng] of neighborhoods) q.run('INSERT OR IGNORE INTO neighborhoods (city_id, name, lat, lng) VALUES (?,?,?,?)', city.id, n, lat, lng);
  setSetting('require_approval', true);
});

const masterEmail = process.env.SEED_MASTER_EMAIL || 'master@vitrine.local';
const masterPass = process.env.SEED_MASTER_PASSWORD || 'Master@2026';
if (!q.get('SELECT 1 AS x FROM users WHERE email = ?', masterEmail)) {
  insert('users', { id: uid(), name: 'Administrador Master', email: masterEmail, password_hash: hash(masterPass), role: 'master' });
  console.log(`Usuário master criado: ${masterEmail} / ${masterPass}  (troque a senha após o primeiro acesso)`);
}

if (withDemo && !q.get("SELECT 1 AS x FROM users WHERE email = 'ana@demo.com'")) {
  const cat = (name) => q.get('SELECT id FROM categories WHERE name = ?', name).id;
  const nb = (name) => q.get('SELECT id, city_id FROM neighborhoods WHERE name = ?', name);
  const cityId = (name) => q.get('SELECT id FROM cities WHERE name = ?', name).id;
  const region = q.get("SELECT id FROM regions WHERE slug = 'aracatuba'");
  const demoPass = hash('Demo@2026');

  insert('users', { id: uid(), name: 'Equipe Suporte', email: 'admin@demo.com', password_hash: demoPass, role: 'admin' });

  const clients = ['Mariana Costa', 'Juliana Mendes', 'Carlos Pereira', 'Fernanda Lima', 'Roberto Alves', 'Silvia Helena', 'Paula Rocha', 'Diego Santos'].map((name, i) => {
    const id = uid();
    insert('users', { id, name, email: i === 0 ? 'cliente@demo.com' : `cliente${i}@demo.com`, password_hash: demoPass, role: 'client', phone: `1899100000${i}` });
    return { id, name };
  });

  const pros = [
    { email: 'ana@demo.com', name: 'Ana Silva', cat: 'Manicures e pedicures', nb: 'Centro', serves: ['Birigui'], plan: 'pro', headline: 'Unhas em gel, fibra e esmaltação impecável',
      bio: 'Especialista em unhas de gel, fibra de vidro e esmaltação tradicional. Atendimento com hora marcada, materiais esterilizados e ambiente climatizado para o seu bem-estar.',
      avatar: 'https://i.pravatar.cc/300?u=a1', cover: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&q=80&w=1400',
      services: [['Manicure simples', 3500, 'fixed', 45], ['Pedicure simples', 4000, 'fixed', 50], ['Alongamento em gel', 12000, 'fixed', 120], ['Manutenção do gel', 8000, 'fixed', 90]],
      gallery: ['https://images.unsplash.com/photo-1522337660859-02fbefca4702?auto=format&fit=crop&q=80&w=800'] },
    { email: 'beatriz@demo.com', name: 'Beatriz Doces', cat: 'Confeitaria e doces', nb: 'Planalto', serves: ['Birigui', 'Guararapes', 'Bilac'], plan: 'premium', headline: 'Bolos decorados e doces finos para sua festa',
      bio: 'Bolos decorados para todas as ocasiões. Docinhos gourmet, opções tradicionais e personalizadas para sua festa ser inesquecível. Encomendas com 5 dias de antecedência.',
      avatar: 'https://i.pravatar.cc/300?u=b2', cover: 'https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&q=80&w=1400',
      services: [['Bolo decorado (kg)', 7500, 'fixed'], ['Cento de brigadeiros gourmet', 9000, 'fixed'], ['Kit festa (20 pessoas)', 25000, 'from']],
      gallery: ['https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&q=80&w=800'] },
    { email: 'camila@demo.com', name: 'Camila Tranças', cat: 'Trancistas', city: 'Birigui', serves: ['Araçatuba', 'Coroados'], plan: 'pro', headline: 'Box braids, nagô e twist com acabamento perfeito',
      bio: 'Tranças nagô, box braids, twist e muito mais. Trabalho com materiais de alta qualidade e técnicas que protegem seu cabelo natural.',
      avatar: 'https://i.pravatar.cc/300?u=c3', cover: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&q=80&w=1400',
      services: [['Box braids', 18000, 'from', 300], ['Nagô (metade)', 8000, 'fixed', 120], ['Manutenção', 10000, 'fixed', 150]],
      gallery: ['https://images.unsplash.com/photo-1620614064506-c87dffeec697?auto=format&fit=crop&q=80&w=800'] },
    { email: 'joao@demo.com', name: 'Tech Solutions — João', cat: 'Técnicos de informática', nb: 'Vila Mendonça', plan: 'free', atHome: 1, headline: 'Formatação, upgrade e manutenção em domicílio',
      bio: 'Manutenção de computadores e notebooks. Formatação, limpeza preventiva, upgrade de hardware (SSD, RAM). Atendimento a domicílio em toda a cidade.',
      avatar: 'https://i.pravatar.cc/300?u=t4', cover: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&q=80&w=1400',
      services: [['Formatação com backup', 12000, 'fixed'], ['Limpeza preventiva', 9000, 'fixed'], ['Visita técnica', 5000, 'fixed']], gallery: [] },
    { email: 'larissa@demo.com', name: 'Larissa Sobrancelhas', cat: 'Sobrancelhas e cílios', nb: 'Centro', plan: 'premium', headline: 'Design com henna, brow lamination e cílios fio a fio',
      bio: 'Especialista em design de sobrancelhas com henna, brow lamination e extensão de cílios fio a fio. Realço o seu olhar com naturalidade.',
      avatar: 'https://i.pravatar.cc/300?img=5', cover: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?auto=format&fit=crop&q=80&w=1400',
      services: [['Design com henna', 4500, 'fixed', 40], ['Extensão de cílios volume brasileiro', 15000, 'fixed', 120], ['Brow lamination', 11000, 'fixed', 60]],
      gallery: ['https://images.unsplash.com/photo-1588514986617-5e8a605f6620?auto=format&fit=crop&q=80&w=800'] },
    { email: 'lourdes@demo.com', name: 'Marmitas da Vó Lourdes', cat: 'Marmitas e refeições', city: 'Guararapes', plan: 'free', headline: 'Comida caseira entregue no seu trabalho',
      bio: 'Comida caseira com gostinho de infância. Marmitas saudáveis, fit e tradicionais. Entregamos no seu trabalho ou residência.',
      avatar: 'https://i.pravatar.cc/300?img=9', cover: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&q=80&w=1400',
      services: [['Marmita tradicional média', 1800, 'fixed'], ['Marmita fit pequena', 1600, 'fixed'], ['Pacote mensal (20 dias)', 32000, 'fixed']],
      gallery: ['https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&q=80&w=800'] },
    { email: 'espaco@demo.com', name: 'Espaço Cabelo & Arte', cat: 'Cabeleireiros', nb: 'Nova Iorque', plan: 'pro', headline: 'Cortes, mechas e tratamentos capilares',
      bio: 'Cortes modernos, mechas, luzes e tratamentos capilares como progressivas e botox. Transforme seu visual com quem entende.',
      avatar: 'https://i.pravatar.cc/300?img=42', cover: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80&w=1400',
      services: [['Corte feminino', 6000, 'fixed', 60], ['Mechas / luzes', 25000, 'from', 240], ['Escova progressiva', 18000, 'from', 180]], gallery: [] },
    { email: 'festas@demo.com', name: 'Festas Encantadas Decor', cat: 'Decoração de festas', nb: 'Umuarama', serves: ['Birigui', 'Guararapes', 'Coroados', 'Glicério', 'Bilac', 'Penápolis', 'Santo Antônio do Aracanguá'], plan: 'premium', headline: 'Cenários mágicos para festas e eventos',
      bio: 'Decoração para festas infantis, casamentos, 15 anos e formaturas. Criamos cenários mágicos para o seu evento inesquecível.',
      avatar: 'https://i.pravatar.cc/300?img=33', cover: 'https://images.unsplash.com/photo-1530103862676-de8892bf3cb4?auto=format&fit=crop&q=80&w=1400',
      services: [['Decoração infantil completa', 80000, 'from'], ['Arranjo de balões desconstruído', 15000, 'fixed'], ['Pegue e monte', 25000, 'fixed']],
      gallery: ['https://images.unsplash.com/photo-1530103862676-de8892bf3cb4?auto=format&fit=crop&q=80&w=800'] },
    { email: 'maria@demo.com', name: 'Dona Maria Passadeira', cat: 'Diaristas e passadeiras', nb: 'Planalto', plan: 'free', atHome: 1, headline: 'Passadoria por diária ou por cesto',
      bio: 'Serviço de passar roupa com agilidade e qualidade. Cuido das suas roupas com muito zelo. Trabalho por diária ou por cesto.',
      avatar: 'https://i.pravatar.cc/300?img=44', cover: '',
      services: [['Diária de 8 horas', 15000, 'fixed'], ['Cesto de roupa misto', 4000, 'fixed'], ['Peças sociais finas (kit)', 3000, 'fixed']], gallery: [] },
    { email: 'pedro@demo.com', name: 'Pedro Pinturas', cat: 'Pintores', city: 'Birigui', plan: 'free', atHome: 1, headline: 'Pintura residencial e comercial com acabamento fino',
      bio: 'Pintura interna e externa, textura, grafiato e massa corrida. Orçamento sem compromisso e obra entregue limpa.',
      avatar: 'https://i.pravatar.cc/300?img=12', cover: '',
      services: [['Pintura de cômodo (até 12 m²)', 45000, 'from'], ['Textura / grafiato (m²)', 3500, 'fixed'], ['Visita para orçamento', 0, 'quote']], gallery: [] },
  ];

  const comments = [
    'Excelente profissional! Super pontual e caprichosa. Recomendo muito.',
    'Atendimento impecável, preço justo e resultado acima do esperado.',
    'Já é a terceira vez que contrato e sempre fico satisfeita.',
    'Muito educada e cuidadosa. O ambiente é super agradável.',
    'Ótimo custo-benefício, voltarei com certeza!',
    'Resultado lindo, todo mundo elogiou. Obrigada!',
  ];

  tx(() => {
    pros.forEach((p, i) => {
      const userId = uid();
      const profId = uid();
      insert('users', { id: userId, name: p.name, email: p.email, password_hash: demoPass, role: 'professional', phone: `18997000${100 + i}`, avatar_url: p.avatar });
      const n = p.nb ? nb(p.nb) : { id: null, city_id: cityId(p.city) };
      insert('professionals', {
        id: profId, user_id: userId, slug: slugify(p.name), display_name: p.name, headline: p.headline, bio: p.bio, category_id: cat(p.cat),
        neighborhood_id: n.id, city_id: n.city_id, whatsapp: `18997000${100 + i}`, instagram: slugify(p.name).replace(/-/g, ''),
        avatar_url: p.avatar, cover_url: p.cover, status: 'active', verified: p.plan !== 'free' ? 1 : 0, attends_at_home: p.atHome || 0,
        pix_key: p.email, document: null,
        business_hours: JSON.stringify({ seg: '09:00–18:00', ter: '09:00–18:00', qua: '09:00–18:00', qui: '09:00–18:00', sex: '09:00–18:00', sab: '09:00–13:00', dom: 'Fechado' }),
        created_at: new Date(Date.now() - (60 + i * 9) * 86400000).toISOString(),
      });
      p.services.forEach(([name, price, type, dur], s) =>
        insert('services', { id: uid(), professional_id: profId, name, price_cents: price, price_type: type, duration_min: dur ?? null, sort: s }));
      p.gallery.forEach((url, g) => insert('gallery', { id: uid(), professional_id: profId, url, sort: g }));
      for (const c of p.serves || []) q.run('INSERT INTO professional_cities (professional_id, city_id) VALUES (?, ?)', profId, cityId(c));

      if (p.plan !== 'free') {
        const plan = q.get('SELECT * FROM plans WHERE code = ?', p.plan);
        const subId = uid();
        insert('subscriptions', { id: subId, professional_id: profId, plan_id: plan.id, status: 'pending', cycle: i % 2 ? 'yearly' : 'monthly',
          amount_cents: i % 2 ? plan.price_yearly_cents : plan.price_monthly_cents, provider: 'simulated' });
        activateSubscription(subId, { method: 'simulado' });
      }

      clients.slice(0, 3 + (i % 5)).forEach((c, k) => {
        insert('reviews', { id: uid(), professional_id: profId, client_user_id: c.id, author_name: c.name.replace(/ (\S)\S*$/, ' $1.'), rating: k % 4 === 3 ? 4 : 5,
          comment: comments[(i + k) % comments.length], created_at: new Date(Date.now() - (k * 6 + i) * 86400000).toISOString(),
          reply: k === 0 ? 'Muito obrigada pela confiança! Te espero na próxima 💛' : null });
      });
      recomputeRating(profId);

      for (let d = 0; d < 30; d++) {
        const day = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
        const views = 8 + Math.floor(Math.random() * 30) + (p.plan === 'premium' ? 25 : 0);
        q.run('INSERT INTO profile_stats (professional_id, day, views, whatsapp_clicks) VALUES (?,?,?,?)', profId, day, views, Math.floor(views * 0.18));
      }

      // Dados de gestão (CRM/agenda/recibos) para a conta de demonstração da Ana
      if (p.email === 'ana@demo.com') {
        const svc = q.all('SELECT * FROM services WHERE professional_id = ?', profId);
        const statuses = ['new', 'new', 'contacted', 'quoted', 'won', 'won', 'lost'];
        clients.forEach((c, k) => {
          const custId = upsertCustomer(profId, { name: c.name, phone: `1899100000${k}`, email: null, userId: c.id });
          insert('leads', { id: uid(), professional_id: profId, client_user_id: c.id, customer_id: custId, service_id: svc[k % svc.length].id, name: c.name,
            phone: `1899100000${k}`, message: 'Olá! Gostaria de saber a disponibilidade para esta semana.', status: statuses[k % statuses.length], value_cents: ['quoted', 'won', 'contacted'].includes(statuses[k % statuses.length]) ? svc[k % svc.length].price_cents * 2 : null,
            created_at: new Date(Date.now() - k * 2 * 86400000).toISOString() });
          for (let a = 0; a < 2; a++) {
            const start = new Date(); start.setDate(start.getDate() + (k - 3) + a * 7); start.setHours(9 + (k % 8), 0, 0, 0);
            const s = svc[(k + a) % svc.length];
            insert('appointments', { id: uid(), professional_id: profId, customer_id: custId, service_id: s.id, title: `${s.name} — ${c.name.split(' ')[0]}`,
              starts_at: start.toISOString(), ends_at: new Date(start.getTime() + (s.duration_min || 60) * 60000).toISOString(),
              status: start < new Date() ? 'done' : 'confirmed', price_cents: s.price_cents });
          }
          if (k < 4) {
            q.run('UPDATE professionals SET receipt_seq = receipt_seq + 1 WHERE id = ?', profId);
            const n = q.get('SELECT receipt_seq FROM professionals WHERE id = ?', profId).receipt_seq;
            insert('receipts', { id: uid(), professional_id: profId, customer_id: custId, number: n, customer_name: c.name, description: svc[k % svc.length].name,
              amount_cents: svc[k % svc.length].price_cents, payment_method: 'pix', issued_at: new Date(Date.now() - k * 86400000).toISOString() });
          }
        });
      }
    });

    // Um cadastro aguardando aprovação, para demonstrar o fluxo do admin
    const pendingUser = uid();
    insert('users', { id: pendingUser, name: 'Rafael Eletricista', email: 'rafael@demo.com', password_hash: demoPass, role: 'professional', phone: '18997009999' });
    const n = nb('Aviação');
    insert('professionals', { id: uid(), user_id: pendingUser, slug: 'rafael-eletricista', display_name: 'Rafael Eletricista', headline: 'Instalações e reparos elétricos',
      bio: 'Eletricista com 10 anos de experiência em instalações residenciais e comerciais.', category_id: cat('Eletricistas'), neighborhood_id: n.id, city_id: n.city_id,
      whatsapp: '18997009999', status: 'pending', attends_at_home: 1 });

    // Gestor regional (enxerga só a região de Araçatuba no admin)
    const regionalId = uid();
    insert('users', { id: regionalId, name: 'Gestora Regional Araçatuba', email: 'regional@demo.com', password_hash: demoPass, role: 'regional' });
    q.run('INSERT INTO user_regions (user_id, region_id) VALUES (?, ?)', regionalId, region.id);
    q.run("UPDATE users SET region_id = ? WHERE region_id IS NULL AND role IN ('client','professional')", region.id);

    // Interessados em regiões que ainda vão abrir
    const campinas = q.get("SELECT id FROM regions WHERE slug = 'campinas'").id;
    [['Lucas Andrade', 'professional', 'Valinhos', 'Eletricistas'], ['Renata Souza', 'professional', 'Campinas', 'Manicures e pedicures'], ['Tiago Melo', 'client', 'Sumaré', null]]
      .forEach(([name, type, city, category], k) => insert('waitlist', { region_id: campinas, type, name, email: `interessado${k}@demo.com`, city, category }));
  });

  console.log('Dados de demonstração criados. Senha de todas as contas demo: Demo@2026');
  console.log('  Profissional (plano Pro): ana@demo.com | Premium: beatriz@demo.com | Grátis: joao@demo.com');
  console.log('  Cliente: cliente@demo.com | Admin: admin@demo.com | Gestor regional: regional@demo.com');
}
console.log('Seed concluído.');
