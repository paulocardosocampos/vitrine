import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider, RequireRole } from './lib/auth';
import { ToastProvider, Spinner } from './components/ui';
import PublicLayout from './layouts/PublicLayout';
import PanelLayout from './layouts/PanelLayout';
import Home from './pages/public/Home';

// Divisão de código por área: o visitante não baixa o painel nem o admin.
const Search = lazy(() => import('./pages/public/Search'));
const Profile = lazy(() => import('./pages/public/Profile'));
const ForPros = lazy(() => import('./pages/public/ForPros'));
const auth = () => import('./pages/public/Auth');
const Login = lazy(() => auth().then((m) => ({ default: m.Login })));
const Register = lazy(() => auth().then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => auth().then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => auth().then((m) => ({ default: m.ResetPassword })));
const misc = () => import('./pages/public/Misc');
const PayLink = lazy(() => misc().then((m) => ({ default: m.PayLink })));
const Terms = lazy(() => misc().then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => misc().then((m) => ({ default: m.Privacy })));
const NotFound = lazy(() => misc().then((m) => ({ default: m.NotFound })));

const acc = () => import('./pages/account/Account');
const MyRequests = lazy(() => acc().then((m) => ({ default: m.MyRequests })));
const MyFavorites = lazy(() => acc().then((m) => ({ default: m.MyFavorites })));
const MyReviews = lazy(() => acc().then((m) => ({ default: m.MyReviews })));
const AccountSettings = lazy(() => acc().then((m) => ({ default: m.AccountSettings })));

const Overview = lazy(() => import('./pages/pro/Overview'));
const ProfileEdit = lazy(() => import('./pages/pro/ProfileEdit'));
const show = () => import('./pages/pro/Showcase');
const Services = lazy(() => show().then((m) => ({ default: m.Services })));
const Gallery = lazy(() => show().then((m) => ({ default: m.Gallery })));
const ProReviews = lazy(() => show().then((m) => ({ default: m.ProReviews })));
const Leads = lazy(() => import('./pages/pro/Leads'));
const Agenda = lazy(() => import('./pages/pro/Agenda'));
const biz = () => import('./pages/pro/Business');
const Customers = lazy(() => biz().then((m) => ({ default: m.Customers })));
const Receipts = lazy(() => biz().then((m) => ({ default: m.Receipts })));
const ReceiptPrint = lazy(() => biz().then((m) => ({ default: m.ReceiptPrint })));
const PaymentLinks = lazy(() => biz().then((m) => ({ default: m.PaymentLinks })));
const sub = () => import('./pages/pro/Subscription');
const Subscription = lazy(() => sub().then((m) => ({ default: m.default })));
const SimulatedCheckout = lazy(() => sub().then((m) => ({ default: m.SimulatedCheckout })));

const adm = () => import('./pages/admin/Admin');
const A = (name) => lazy(() => adm().then((m) => ({ default: m[name] })));
const AdminDashboard = A('AdminDashboard');
const AdminProfessionals = A('AdminProfessionals');
const AdminRegions = A('AdminRegions');
const AdminWaitlist = A('AdminWaitlist');
const AdminUsers = A('AdminUsers');
const AdminReviews = A('AdminReviews');
const AdminCatalog = A('AdminCatalog');
const AdminPlans = A('AdminPlans');
const AdminFinance = A('AdminFinance');
const AdminAudit = A('AdminAudit');
const AdminSettings = A('AdminSettings');

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/buscar" element={<Search />} />
                <Route path="/p/:slug" element={<Profile />} />
                <Route path="/para-profissionais" element={<ForPros />} />
                <Route path="/planos" element={<ForPros />} />
                <Route path="/entrar" element={<Login />} />
                <Route path="/cadastro" element={<Register />} />
                <Route path="/esqueci-senha" element={<ForgotPassword />} />
                <Route path="/redefinir-senha" element={<ResetPassword />} />
                <Route path="/pagar/:id" element={<PayLink />} />
                <Route path="/termos" element={<Terms />} />
                <Route path="/privacidade" element={<Privacy />} />
                <Route path="*" element={<NotFound />} />
              </Route>

              <Route path="/conta" element={<RequireRole><PanelLayout area="client" /></RequireRole>}>
                <Route index element={<MyRequests />} />
                <Route path="favoritos" element={<MyFavorites />} />
                <Route path="avaliacoes" element={<MyReviews />} />
                <Route path="dados" element={<AccountSettings />} />
              </Route>

              <Route path="/painel" element={<RequireRole roles={['professional']}><PanelLayout area="pro" /></RequireRole>}>
                <Route index element={<Overview />} />
                <Route path="perfil" element={<ProfileEdit />} />
                <Route path="servicos" element={<Services />} />
                <Route path="galeria" element={<Gallery />} />
                <Route path="avaliacoes" element={<ProReviews />} />
                <Route path="pedidos" element={<Leads />} />
                <Route path="agenda" element={<Agenda />} />
                <Route path="clientes" element={<Customers />} />
                <Route path="recibos" element={<Receipts />} />
                <Route path="recibos/:id" element={<ReceiptPrint />} />
                <Route path="cobrancas" element={<PaymentLinks />} />
                <Route path="assinatura" element={<Subscription />} />
                <Route path="assinatura/simulada/:id" element={<SimulatedCheckout />} />
              </Route>

              <Route path="/admin" element={<RequireRole roles={['admin', 'master', 'regional']}><PanelLayout area="admin" /></RequireRole>}>
                <Route index element={<AdminDashboard />} />
                <Route path="financeiro" element={<RequireRole roles={['admin', 'master']}><AdminFinance /></RequireRole>} />
                <Route path="profissionais" element={<AdminProfessionals />} />
                <Route path="usuarios" element={<RequireRole roles={['admin', 'master']}><AdminUsers /></RequireRole>} />
                <Route path="avaliacoes" element={<AdminReviews />} />
                <Route path="catalogo" element={<RequireRole roles={['admin', 'master']}><AdminCatalog /></RequireRole>} />
                <Route path="regioes" element={<AdminRegions />} />
                <Route path="lista-de-espera" element={<AdminWaitlist />} />
                <Route path="planos" element={<RequireRole roles={['master']}><AdminPlans /></RequireRole>} />
                <Route path="configuracoes" element={<RequireRole roles={['master']}><AdminSettings /></RequireRole>} />
                <Route path="auditoria" element={<RequireRole roles={['admin', 'master']}><AdminAudit /></RequireRole>} />
              </Route>
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
