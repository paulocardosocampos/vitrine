import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Copy, CheckCircle2, CreditCard, Compass } from 'lucide-react';
import { api } from '../../lib/api';
import { money, date } from '../../lib/format';
import { Avatar, Empty, Spinner, useFetch, useToast } from '../../components/ui';
import { useMeta } from '../../lib/auth';
import './public.css';

/** Página pública do link de pagamento (PIX / Mercado Pago). */
export function PayLink() {
  const { id } = useParams();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const { data: l, loading, error } = useFetch(() => api.get(`/pay/${id}`), [id]);
  if (loading) return <Spinner />;
  if (error) return <div className="container" style={{ padding: 80 }}><Empty title="Link de pagamento não encontrado" /></div>;
  const copy = async () => { await navigator.clipboard.writeText(l.pix_payload); setCopied(true); toast('Código PIX copiado!'); };
  return (
    <div className="auth-wrap">
      <div className="card card-pad auth-card stack center">
        <div className="row" style={{ justifyContent: 'center' }}><Avatar src={l.avatar_url} name={l.display_name} size={56} /></div>
        <div><p className="small muted">Cobrança de</p><h2 style={{ fontSize: '1.2rem' }}>{l.display_name}</h2></div>
        <div style={{ background: 'var(--bg)', borderRadius: 14, padding: 18 }}>
          <p className="bold">{l.title}</p>
          {l.description && <p className="small muted">{l.description}</p>}
          <p style={{ fontSize: '2.2rem', fontWeight: 800, letterSpacing: '-0.03em' }}>{money(l.amount_cents)}</p>
          <p className="xs muted">Emitido em {date(l.created_at)}</p>
        </div>
        {l.status === 'paid' && <div className="alert alert-success" style={{ justifyContent: 'center' }}><CheckCircle2 size={18} /> Pagamento confirmado. Obrigado!</div>}
        {l.status === 'canceled' && <div className="alert alert-danger">Esta cobrança foi cancelada.</div>}
        {l.status === 'open' && (
          <>
            {l.pix_qr && (
              <>
                <p className="bold">Pague com PIX</p>
                <img src={l.pix_qr} alt="QR Code PIX" style={{ width: 220, margin: '0 auto', borderRadius: 12 }} />
                <div className="kbd-copy" style={{ textAlign: 'left' }}>{l.pix_payload}</div>
                <button className="btn btn-primary btn-block" onClick={copy}>{copied ? <><CheckCircle2 size={16} /> Copiado</> : <><Copy size={16} /> Copiar código PIX</>}</button>
              </>
            )}
            {l.mp_url && <a href={l.mp_url} className="btn btn-outline btn-block"><CreditCard size={16} /> Pagar com cartão (Mercado Pago)</a>}
            <p className="xs muted">Após pagar, envie o comprovante ao profissional. O valor vai direto para a conta dele.</p>
          </>
        )}
        <Link to={`/p/${l.slug}`} className="small text-primary bold">Ver perfil do profissional</Link>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="container" style={{ padding: '80px 20px' }}>
      <Empty icon={Compass} title="Página não encontrada" action={<Link to="/" className="btn btn-primary">Voltar ao início</Link>}>O endereço pode estar errado ou a página foi removida.</Empty>
    </div>
  );
}

export function Terms() {
  const meta = useMeta();
  const name = meta?.appName || 'Vitrine';
  return (
    <div className="container legal">
      <h1>Termos de Uso</h1>
      <p className="muted">Última atualização: {new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</p>
      <div className="alert alert-warning mt-2">Modelo de referência. Revise com um advogado antes do lançamento comercial.</div>
      <h2>1. O serviço</h2>
      <p>A {name} é uma plataforma que conecta pessoas que procuram serviços (“Clientes”) a prestadores autônomos e empresas (“Profissionais”), além de oferecer ferramentas de gestão aos Profissionais.</p>
      <h2>2. Papel da plataforma</h2>
      <p>A {name} não presta os serviços anunciados, não é parte da negociação entre Cliente e Profissional e não se responsabiliza pela execução, qualidade, preço ou pagamento dos serviços contratados diretamente entre eles.</p>
      <h2>3. Cadastro</h2>
      <ul>
        <li>O usuário deve fornecer informações verdadeiras e mantê-las atualizadas.</li>
        <li>Perfis profissionais passam por análise e podem ser recusados ou suspensos em caso de informações falsas, conteúdo impróprio ou violação destes termos.</li>
        <li>O usuário é responsável pela guarda de sua senha.</li>
      </ul>
      <h2>4. Planos e assinaturas</h2>
      <ul>
        <li>O plano Grátis é oferecido sem custo e pode ter limites de uso.</li>
        <li>Planos pagos são cobrados de forma recorrente (mensal ou anual) via Mercado Pago, até o cancelamento.</li>
        <li>O cancelamento pode ser feito a qualquer momento pelo painel, mantendo o acesso até o fim do período já pago. Não há reembolso proporcional, exceto quando exigido por lei (direito de arrependimento de 7 dias — CDC art. 49).</li>
        <li>Os preços podem ser reajustados mediante aviso prévio de 30 dias.</li>
      </ul>
      <h2>5. Avaliações</h2>
      <p>Avaliações devem refletir experiências reais. Conteúdo ofensivo, falso ou discriminatório será removido pela moderação. Profissionais podem responder publicamente e denunciar avaliações.</p>
      <h2>6. Condutas proibidas</h2>
      <ul><li>Anunciar serviços ilegais ou que exijam habilitação que o Profissional não possua;</li><li>Usar dados de outros usuários para fins diversos do contato comercial solicitado;</li><li>Tentar burlar mecanismos de segurança da plataforma.</li></ul>
      <h2>7. Foro</h2>
      <p>Fica eleito o foro da comarca de domicílio do consumidor para dirimir quaisquer controvérsias.</p>
    </div>
  );
}

export function Privacy() {
  const meta = useMeta();
  const name = meta?.appName || 'Vitrine';
  return (
    <div className="container legal">
      <h1>Política de Privacidade</h1>
      <p className="muted">Em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
      <div className="alert alert-warning mt-2">Modelo de referência. Revise com um advogado e indique o encarregado (DPO) antes do lançamento.</div>
      <h2>Dados que coletamos</h2>
      <ul>
        <li><strong>Conta:</strong> nome, e-mail, telefone e senha (armazenada de forma criptografada).</li>
        <li><strong>Vitrine do profissional:</strong> nome comercial, categoria, bairro, fotos, serviços, preços e contatos — publicados intencionalmente.</li>
        <li><strong>Pedidos de orçamento:</strong> nome, telefone e mensagem, compartilhados apenas com o profissional escolhido, mediante consentimento.</li>
        <li><strong>Gestão (CRM, agenda, recibos):</strong> dados de clientes inseridos pelo próprio profissional, que atua como controlador desses dados; a {name} atua como operadora.</li>
        <li><strong>Uso:</strong> contagem agregada de visitas e cliques em perfis, sem rastreamento publicitário.</li>
      </ul>
      <h2>Finalidades e bases legais</h2>
      <p>Execução de contrato (prestar o serviço), consentimento (contato com profissionais e comunicações de marketing), legítimo interesse (segurança e prevenção a fraudes) e cumprimento de obrigação legal.</p>
      <h2>Compartilhamento</h2>
      <p>Não vendemos dados. Compartilhamos apenas com: o profissional que você contatar; o Mercado Pago, para processar pagamentos; e provedores de infraestrutura (hospedagem e e-mail), sob contrato.</p>
      <h2>Cookies</h2>
      <p>Usamos somente cookies essenciais de sessão e segurança.</p>
      <h2>Seus direitos</h2>
      <p>Você pode acessar, corrigir, exportar (portabilidade) e excluir seus dados a qualquer momento em <Link to="/conta/dados" className="text-primary bold">Minha conta › Dados e privacidade</Link>. A exclusão remove definitivamente a conta e os dados vinculados.</p>
      <h2>Contato</h2>
      <p>Dúvidas sobre privacidade: fale com o nosso encarregado pelo canal de suporte.</p>
    </div>
  );
}
