import { lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, LayoutGrid, Map as MapIcon, SearchX, LocateFixed } from 'lucide-react';
import { useMeta } from '../../lib/auth';
import { api, qs } from '../../lib/api';
import { Empty, Pagination, Spinner, useToast } from '../../components/ui';
import { RegionBanner, useNearMe } from '../../components/Region';
import ProfessionalCard from '../../components/ProfessionalCard';
import '../../components/ProfessionalCard.css';
import './public.css';

const MapView = lazy(() => import('../../components/MapView'));

export default function Search() {
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') || '');
  const [view, setView] = useState('grid');
  const [state, setState] = useState({ loading: true, items: [], total: 0, pages: 1 });
  const [otherRegion, setOtherRegion] = useState(null);
  const near = useNearMe();
  const toast = useToast();

  const f = {
    q: params.get('q') || '',
    category: params.get('categoria') || '',
    city: params.get('cidade') || '',
    neighborhood: params.get('bairro') || '',
    lat: params.get('lat') || '',
    lng: params.get('lng') || '',
    minRating: params.get('nota') || '',
    atHome: params.get('domicilio') || '',
    sort: params.get('ordem') || 'relevance',
    page: Number(params.get('pagina') || 1),
  };

  useEffect(() => {
    setState((s) => ({ ...s, loading: true }));
    api.get('/professionals' + qs({ ...f, limit: view === 'map' ? 48 : 12, page: view === 'map' ? 1 : f.page }))
      .then((r) => setState({ loading: false, ...r }))
      .catch(() => setState({ loading: false, items: [], total: 0, pages: 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, view]);

  const set = (key, value) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value); else p.delete(key);
    if (key !== 'pagina') p.delete('pagina');
    if (key === 'cidade') p.delete('bairro'); // bairro depende da cidade
    if (key === 'ordem' && value !== 'distance') { p.delete('lat'); p.delete('lng'); }
    setParams(p);
  };

  // "Perto de mim": ordena por distância e, se a pessoa estiver em outra região, sugere o domínio certo.
  const nearMe = async () => {
    const c = await near.locate();
    if (!c) return;
    const p = new URLSearchParams(params);
    p.set('lat', c.lat); p.set('lng', c.lng); p.set('ordem', 'distance');
    p.delete('perto'); p.delete('pagina');
    setParams(p);
    api.get(`/regions/nearest?lat=${c.lat}&lng=${c.lng}`).then((r) => setOtherRegion(r && !r.isCurrent && r.km < 120 ? r : null)).catch(() => {});
  };
  useEffect(() => { if (params.get('perto')) nearMe(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (near.error) toast(near.error, 'error'); }, [near.error]); // eslint-disable-line react-hooks/exhaustive-deps

  const cityNeighborhoods = f.city ? (meta?.neighborhoods || []).filter((n) => String(n.city_id) === f.city) : [];
  const cityName = meta?.cities?.find((c) => String(c.id) === f.city)?.name;
  const multiCity = (meta?.cities?.length || 0) > 1;

  const catName = meta?.categories?.find((c) => c.slug === f.category)?.name;
  const where = cityName || meta?.region?.name;

  return (
    <>
      {otherRegion && <RegionBanner suggestion={otherRegion} />}
      <div className="search-top">
        <div className="container">
          <h1 style={{ fontSize: '1.6rem' }}>{catName || 'Encontre profissionais'}{where && <span className="muted" style={{ fontWeight: 500 }}> em {where}</span>}</h1>
          <p className="muted mt-1">{state.loading ? 'Buscando…' : `${state.total} ${state.total === 1 ? 'profissional encontrado' : 'profissionais encontrados'}`}</p>
          <form className="search-bar mt-2" onSubmit={(e) => { e.preventDefault(); set('q', text.trim()); }}>
            <input className="input" placeholder="Busque por nome, serviço ou especialidade…" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn btn-primary"><SearchIcon size={18} /> Buscar</button>
          </form>
        </div>
      </div>

      <div className="container search-layout">
        <aside className="filters">
          <div className="field">
            <label>Categoria</label>
            <select className="select" value={f.category} onChange={(e) => set('categoria', e.target.value)}>
              <option value="">Todas</option>
              {meta?.categories?.map((c) => <option key={c.id} value={c.slug}>{c.name} ({c.total})</option>)}
            </select>
          </div>
          {multiCity && (
            <div className="field">
              <label>Cidade</label>
              <select className="select" value={f.city} onChange={(e) => set('cidade', e.target.value)}>
                <option value="">Toda a região</option>
                {meta.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {f.city && <span className="field-hint">Inclui quem vem de cidades vizinhas atender em {cityName}.</span>}
            </div>
          )}
          {(multiCity ? cityNeighborhoods : meta?.neighborhoods || []).length > 0 && (
            <div className="field">
              <label>Bairro</label>
              <select className="select" value={f.neighborhood} onChange={(e) => set('bairro', e.target.value)}>
                <option value="">Todos</option>
                {(multiCity ? cityNeighborhoods : meta.neighborhoods).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
              </select>
            </div>
          )}
          <button className={`btn btn-sm ${f.sort === 'distance' ? 'btn-primary' : 'btn-outline'}`} onClick={nearMe} disabled={near.loading}>
            <LocateFixed size={15} /> {near.loading ? 'Localizando…' : f.sort === 'distance' ? 'Ordenado por distância' : 'Perto de mim'}
          </button>
          <div className="field">
            <label>Avaliação mínima</label>
            <div className="row wrap" style={{ gap: 6 }}>
              {[['', 'Todas'], ['4', '4+ ★'], ['4.5', '4,5+ ★']].map(([v, l]) => (
                <button key={l} className={`chip ${f.minRating === v ? 'active' : ''}`} onClick={() => set('nota', v)}>{l}</button>
              ))}
            </div>
          </div>
          <label className="switch"><input type="checkbox" checked={!!f.atHome} onChange={(e) => set('domicilio', e.target.checked ? '1' : '')} /> Atende a domicílio</label>
          {(f.category || f.city || f.neighborhood || f.minRating || f.atHome || f.q || f.lat) && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setText(''); setParams({}); }}>Limpar filtros</button>
          )}
        </aside>

        <section>
          <div className="row-between mb-2">
            <select className="select" style={{ width: 'auto', height: 38 }} value={f.sort} onChange={(e) => set('ordem', e.target.value)} aria-label="Ordenar">
              <option value="relevance">Mais relevantes</option>
              <option value="rating">Melhor avaliados</option>
              <option value="reviews">Mais avaliados</option>
              <option value="price">Menor preço</option>
              <option value="newest">Mais recentes</option>
              {f.lat && <option value="distance">Mais perto de mim</option>}
            </select>
            <div className="row" style={{ gap: 4 }}>
              <button className={`chip ${view === 'grid' ? 'active' : ''}`} onClick={() => setView('grid')}><LayoutGrid size={15} /> Lista</button>
              <button className={`chip ${view === 'map' ? 'active' : ''}`} onClick={() => setView('map')}><MapIcon size={15} /> Mapa</button>
            </div>
          </div>

          {state.loading ? (
            <div className="pgrid">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 300 }} />)}</div>
          ) : !state.items.length ? (
            <div className="card"><Empty icon={SearchX} title="Nenhum profissional encontrado">Tente remover alguns filtros ou buscar por outro termo.</Empty></div>
          ) : view === 'map' ? (
            <Suspense fallback={<Spinner />}><MapView items={state.items} center={f.lat ? { lat: +f.lat, lng: +f.lng } : meta?.cities?.find((c) => String(c.id) === f.city) || meta?.region} zoom={f.city || f.lat ? 13 : meta?.region?.zoom || 11} /></Suspense>
          ) : (
            <>
              <div className="pgrid">{state.items.map((p) => <ProfessionalCard key={p.id} p={p} />)}</div>
              <Pagination page={state.page} pages={state.pages} onChange={(n) => { set('pagina', String(n)); window.scrollTo(0, 0); }} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
