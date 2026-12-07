# Vitrine — marketplace de serviços locais por região

Marketplace de serviços locais com ferramentas SaaS para o profissional. Um único sistema atende vários domínios (Vitrine Araçatuba, Vitrine Campinas, Vitrine Bauru…), e cada domínio mostra a sua região.

- **Clientes** encontram profissionais por categoria, cidade e bairro (ou "Perto de mim"), comparam avaliações e pedem orçamento pelo site ou pelo WhatsApp.
- **Profissionais** têm uma vitrine pública e, nos planos pagos, um "escritório de bolso": funil de pedidos, agenda, CRM, recibos e links de pagamento PIX.
- **A plataforma** ganha dinheiro com assinaturas recorrentes (freemium), cobradas pelo Mercado Pago.

## Rodando localmente

Requisitos: **Node.js 22.13 ou superior**. O banco de dados é o SQLite embutido no Node, então não é preciso instalar mais nada.

```bash
npm install
npm run seed     # cria o banco com planos, categorias, bairros e contas de demonstração
npm run dev      # API em :3001 + site em http://localhost:5173
```

Para ver cada região no desenvolvimento, abra **http://aracatuba.localhost:5173**, **http://campinas.localhost:5173**, **http://bauru.localhost:5173** e assim por diante. O Chrome e o Edge já resolvem `*.localhost` sem configuração. `http://localhost:5173` abre a região padrão, que é Araçatuba.

### Contas de demonstração

A senha de todas é `Demo@2026`, exceto a do master.

| Papel | E-mail | O que ver |
|---|---|---|
| Profissional (plano Profissional) | `ana@demo.com` | painel completo com agenda, CRM, recibos e cobranças |
| Profissional (plano Premium) | `beatriz@demo.com` | destaque na busca e selo de verificado |
| Profissional (plano Grátis) | `joao@demo.com` | recursos bloqueados e fluxo de upgrade |
| Cliente | `cliente@demo.com` | pedidos, favoritos e avaliações |
| Admin | `admin@demo.com` | aprovação, moderação e métricas |
| Gestor regional | `regional@demo.com` | o admin restrito à região de Araçatuba |
| Master | `master@vitrine.local` / `Master@2026` | planos, preços, papéis de acesso e configurações |

Na tela de login (somente em desenvolvimento) há atalhos que preenchem essas contas.

Para zerar o banco: pare o servidor e rode `npm run db:reset`.

## Níveis de acesso

| Papel | Pode |
|---|---|
| Visitante | buscar, ver perfis e pedir orçamento |
| Cliente | tudo acima, mais favoritos, acompanhamento de pedidos, avaliações, exportação e exclusão de dados (LGPD) |
| Profissional | vitrine, serviços, galeria, respostas a avaliações e funil de pedidos. **Pagos:** agenda, CRM, recibos, links de pagamento PIX, destaque e selo |
| Gestor regional | aprovação de vitrines, moderação, bairros, lista de espera e métricas **apenas das regiões atribuídas**. Não vê o financeiro nem os usuários |
| Admin | dashboard do negócio (MRR, churn, receita), aprovação de vitrines, selo verificado, plano cortesia, usuários, moderação, categorias, bairros e auditoria |
| Master | tudo acima, mais edição de planos e preços, promoção de admins e gestores regionais, regiões, domínios, cidades e configurações da plataforma |

## Multi-regiões

- **Região** é o mercado de um domínio: uma cidade-sede e as vizinhas com economia integrada. Exemplos: Araçatuba + Birigui, Guararapes, Coroados, Glicério, Bilac, Penápolis…; Bauru + Jaú, Botucatu, Lençóis Paulista…; São Carlos + Araraquara, Ibaté…; Rio Preto + Mirassol, Bady Bassitt…
- **O domínio define a região.** `vitrinecampinas.com.br` mostra Campinas. Não há redirecionamento automático por IP. A localização serve só como sugestão: um banner do tipo "parece que você está perto de…" e o botão **Perto de mim**, que pede permissão ao navegador e ordena os resultados por distância.
- **O profissional** escolhe uma **cidade-base** (o bairro é opcional) e, conforme o plano, outras cidades da região onde atende. No Grátis aparece só na cidade-base, no Profissional em até 5 cidades e no Premium em todas. Esse limite fica em Admin › Planos ("Cidades onde aparece") e é um bom argumento de venda do upgrade.
- **O cliente** vê a região inteira por padrão e pode filtrar por cidade. Quem atende a cidade escolhida aparece mesmo morando na vizinha.
- **Regiões "Em breve"** mostram uma página de lançamento com **lista de espera** para profissionais e clientes, que pode ser exportada em CSV em Admin › Lista de espera. Para abrir uma região, mude a situação para "No ar" em Admin › Regiões.
- **SEO local:** cada domínio recebe título, descrição e canonical próprios no HTML, além de `robots.txt` e `sitemap.xml` da região.

### Apontando os 14 domínios

1. No registro.br, aponte o registro A de cada domínio e do `www` para o IP do servidor. Todos vão para o mesmo servidor.
2. Use um proxy com HTTPS automático. Exemplo de `Caddyfile`:

   ```
   vitrinearacatuba.com.br, www.vitrinearacatuba.com.br,
   vitrinecampinas.com.br, www.vitrinecampinas.com.br,
   vitrinebauru.com.br, www.vitrinebauru.com.br {
       # …liste os demais domínios aqui
       reverse_proxy localhost:3001
   }
   ```

3. Os domínios já vêm cadastrados pelo seed. Para incluir um domínio novo, use Admin › Regiões › editar (o primeiro da lista é o principal). Um domínio que não estiver cadastrado abre a região padrão, definida em Admin › Configurações.
4. Em `APP_URL`, use o domínio principal (por exemplo `https://vitrinearacatuba.com.br`). Os links de e-mails e de pagamentos usam o domínio da própria região.

## Modelo de negócio (configurável em Admin › Planos)

| Plano | Mensal | Anual | Teste grátis | Destaques |
|---|---|---|---|---|
| Grátis | R$ 0 | — | — | 5 serviços, 3 fotos, pedidos ilimitados |
| Profissional | R$ 39,90 | R$ 399 | 14 dias | agenda, CRM, recibos, PIX, relatórios |
| Premium | R$ 69,90 | R$ 699 | 7 dias | tudo, mais topo da busca e selo de verificado |

Regras: o período de teste vale uma vez por profissional. O cancelamento mantém o acesso até o fim do período pago. Há tolerância de 3 dias para pagamentos atrasados, depois a conta volta ao plano Grátis. Os limites de cada plano são aplicados no servidor.

## Pagamentos

- **Sem `MP_ACCESS_TOKEN`:** modo simulado, com um checkout de demonstração que ativa o plano. Bom para testes e apresentações.
- **Com `MP_ACCESS_TOKEN`:** usa as Assinaturas (preapproval) do Mercado Pago. Cadastre o webhook `https://SEU_DOMINIO/api/billing/webhook` com os eventos *Planos e assinaturas* e informe a assinatura secreta em `MP_WEBHOOK_SECRET`.
- **Links de pagamento do profissional:** o PIX copia-e-cola e o QR Code são gerados localmente a partir da chave PIX dele, então o dinheiro vai direto para ele. Se o profissional cadastrar o próprio token do Mercado Pago, o link também aceita cartão.

## Produção

1. Copie `.env.example` para `.env` e defina `NODE_ENV=production`, `APP_URL`, `JWT_SECRET` (32+ caracteres), `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` e `RESEND_API_KEY`.
2. Rode `npm ci && npm run build && npm run seed:prod` (este último cria apenas a estrutura, as 14 regiões com cidades e domínios e o usuário master).
3. Rode `npm start`. Um único processo Node serve a API e o site compilado. Use PM2 ou systemd, atrás de Nginx/Caddy com HTTPS.
4. **Faça backup da pasta `data/`** (banco e uploads). Recomendado: Litestream para backup contínuo do SQLite em um bucket S3.

Uma VPS simples (2 GB de RAM) atende com folga milhares de profissionais. Se o volume crescer muito, a migração para PostgreSQL fica concentrada em `server/db.js`.

## Segurança

Senhas com bcrypt, sessão por JWT em cookie httpOnly/SameSite, validação de toda entrada com Zod, verificação de origem contra CSRF, limite de requisições no login, cadastro, formulários e rotas de rastreamento, cabeçalhos de segurança (Helmet/CSP), isolamento de dados entre profissionais e upload restrito a imagens de até 5 MB. Ações administrativas ficam registradas em log de auditoria.

## Estrutura

```
server/           API Express
  schema.sql      modelo de dados
  billing.js      planos, assinaturas e Mercado Pago
  pix.js          gerador de PIX copia-e-cola (BR Code)
  routes/         auth, public, client (/me), pro (/pro), admin (/admin)
src/
  pages/public    home, busca, perfil, planos, login/cadastro
  pages/account   área do cliente
  pages/pro       painel do profissional
  pages/admin     administração
```

## Pendências antes do lançamento comercial

- Revisar **Termos de Uso** e **Política de Privacidade** com um advogado e nomear o encarregado (DPO).
- Configurar domínio, HTTPS, e-mail transacional e credenciais de produção do Mercado Pago.
- Trocar as imagens de demonstração por fotos reais dos primeiros profissionais.
