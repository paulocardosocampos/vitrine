export default function Privacy() {
    return (
        <div className="container" style={{ padding: '60px 0', maxWidth: '800px' }}>
            <h1 className="mb-6">Política de Privacidade</h1>

            <div className="content-prose" style={{ lineHeight: '1.6', color: 'var(--text-main)' }}>
                <p>Última atualização: 21 de Fevereiro de 2026</p>

                <h2 className="mt-8 mb-4">1. Nosso Compromisso e a LGPD</h2>
                <p>A Privacidade dos nossos usuários e profissionais é uma prioridade na Vitrine Araçatuba. Esta política foi elaborada em conformidade com a <strong>Lei Geral de Proteção de Dados (Lei nº 13.709/2018 - LGPD)</strong>, estabelecendo total transparência sobre como coletamos, usamos, armazenamos e protegemos seus dados.</p>

                <h2 className="mt-8 mb-4">2. Dados que Coletamos</h2>
                <ul className="list-disc pl-6 mb-4">
                    <li><strong>De Profissionais (Cadastro):</strong> Nome/Razão Social, e-mail, telefone (WhatsApp), categoria de atuação, bairro de referência, senha (criptografada) e fotos de portfólio fornecidas voluntariamente.</li>
                    <li><strong>De Clientes (Interações):</strong> Nome, número de telefone e detálhes do serviço solicitado, coletados exclusivamente nos momentos de solicitação de orçamento ou avaliação de serviços prestados.</li>
                    <li><strong>Navegação (Cookies):</strong> Coletamos dados básicos de navegação e preferências do navegador (como profissionais favoritados) através de "Cookies" e do "Armazenamento Local" (`localStorage`) para melhorar a experiência no site.</li>
                </ul>

                <h2 className="mt-8 mb-4">3. Finalidade e Base Legal</h2>
                <p>Os dados tratados pela plataforma possuem as seguintes finalidades, amparadas pelo <strong>Consentimento Inequívoco</strong> (mediante "aceite" visual) e pela necessidade de <strong>Execução de Contrato</strong>:</p>
                <ul className="list-disc pl-6 mb-4">
                    <li>Permitir a criação do perfil público ("Vitrine") e o uso do painel de gerenciamento (Dashboard).</li>
                    <li>Possibilitar que Clientes consigam contactar os Profissionais de maneira direta (encaminhamento via WhatsApp).</li>
                    <li>Validar publicações de depoimentos e controlar estatísticas locais de interesse de serviços.</li>
                </ul>

                <h2 className="mt-8 mb-4">4. Compartilhamento de Dados</h2>
                <p>Nós não vendemos e não alugamos seus dados pessoais para terceiros.</p>
                <p>O compartilhamento ocorre obrigatoriamente quando um Cliente envia um "Pedido de Orçamento"; as informações do Cliente (nome, telefone, serviço) são enviadas, com o consentimento do cliente, diretamente para o celular do Profissional selecionado.</p>
                <p>Eventualmente, dados poderão ser expostos a provedores de infraestrutura e hospedagem, bem como a parceiros financeiros (como provedores de pagamento), caso haja transações.</p>

                <h2 className="mt-8 mb-4">5. Seus Direitos como Titular dos Dados</h2>
                <p>Conforme previsto no Artigo 18 da LGPD, o usuário tem garantido os seguintes direitos:</p>
                <ul className="list-disc pl-6 mb-4">
                    <li>Confirmação da existência e acesso fácil aos dados.</li>
                    <li>Correção de dados incompletos, inexatos ou desatualizados (disponível no menu "Perfil" do Dashboard).</li>
                    <li>Anonimização, bloqueio ou eliminação de dados (disponível no menu "Configurações" através da "Exclusão Permanente de Conta").</li>
                    <li>Revogação do consentimento, a qualquer momento.</li>
                </ul>

                <h2 className="mt-8 mb-4">6. Segurança e Armazenamento</h2>
                <p>Implementamos boas práticas de segurança, tanto técnicas quanto administrativas, para evitar cópias indevidas, vazamentos e alteração por indivíduos não autorizados. Os dados são mantidos enquanto a conta estiver ativa. Ao solicitar deleção, todas informações e arquivos vinculados ao usuário são permanentemente excluídos da nossa base.</p>

                <p className="mt-8">Em caso de dúvidas sobre nossa Política, entre em contato através de nossos canais oficiais de suporte.</p>
            </div>
        </div>
    );
}
