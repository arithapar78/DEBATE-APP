import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bell, Menu, PanelLeft, Search, Sun, Moon } from 'lucide-react'
import { NAV } from './nav'
import { BRAND } from './config'
import { setSettings, useSettings } from './lib/settings'
import { addCards, db, newCard } from './db'
import { day } from './lib/util'
import { Modal, Spinner } from './components/ui'
import Dashboard from './pages/Dashboard'

const Library = lazy(() => import('./pages/Library')); const Cutter = lazy(() => import('./pages/Cutter'))
const Docs = lazy(() => import('./pages/Docs')); const DocEdit = lazy(() => import('./pages/DocEdit'))
const Rhetoric = lazy(() => import('./pages/Rhetoric')); const Flow = lazy(() => import('./pages/Flow'))
const TimerPage = lazy(() => import('./pages/Timer')); const Tournaments = lazy(() => import('./pages/Tournaments'))
const Wiki = lazy(() => import('./pages/Wiki')); const Breaks = lazy(() => import('./pages/Breaks'))
const Bracket = lazy(() => import('./pages/Bracket')); const Drills = lazy(() => import('./pages/Drills'))
const Reviews = lazy(() => import('./pages/Reviews')); const Learn = lazy(() => import('./pages/Learn'))
const Games = lazy(() => import('./pages/Games')); const SettingsPage = lazy(() => import('./pages/Settings'))
const Misc = lazy(() => import('./pages/Misc'))
const ALL = NAV.flatMap(g => g.items.map(i => ({ to: i[0] as string, label: i[1] as string })))

function Palette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''); const [sel, setSel] = useState(0); const nav = useNavigate()
  const data = useLiveQuery(async () => ({ cards: await db.cards.toArray(), docs: await db.docs.toArray(), flows: await db.flows.toArray() }))
  const results = useMemo(() => {
    const items = [
      ...ALL.map(a => ({ ...a, kind: 'Page' })),
      ...(data?.docs ?? []).map(d => ({ to: `/${d.kind === 'block' ? 'blocks' : 'cases'}/${d.id}`, label: d.title, kind: d.kind })),
      ...(data?.flows ?? []).map(f => ({ to: `/flow/${f.id}`, label: f.title, kind: 'flow' })),
      ...(data?.cards ?? []).filter(c => !c.archived).map(c => ({ to: `/library?card=${c.id}`, label: c.tag, kind: 'card' })),
    ]
    const n = q.toLowerCase()
    const hit = items.filter(i => i.label.toLowerCase().includes(n)).slice(0, 12)
    return q ? [...hit, { to: `/library?q=${encodeURIComponent(q)}`, label: `Search evidence for “${q}”`, kind: 'Search' }] : hit
  }, [q, data])
  const go = (i: number) => { if (results[i]) { nav(results[i].to); onClose() } }
  return <Modal title="Command palette" onClose={onClose}>
    <input autoFocus placeholder="Jump to a page, case, flow or card…" aria-label="Command search" value={q} onChange={e => { setQ(e.target.value); setSel(0) }}
      onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, results.length - 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)) } if (e.key === 'Enter') go(sel) }} />
    <div className="list">{results.map((r, i) => <div className="item" key={r.to + i}><button className={`link grow${i === sel ? ' on' : ''}`} onClick={() => go(i)}>{r.label}</button><span className="tag">{r.kind}</span></div>)}</div>
  </Modal>
}
function Notices({ onClose }: { onClose: () => void }) {
  const n = useNotices()
  return <Modal title="Notifications" onClose={onClose}>{n.length ? n.map(x => <Link key={x.text} to={x.to} onClick={onClose}>{x.text}</Link>) : <p className="muted">Nothing needs you right now.</p>}</Modal>
}
/** Notifications are derived from your own data. */
function useNotices() {
  const s = useSettings()
  return useLiveQuery(async () => {
    const out: { text: string; to: string }[] = []
    const soon = day(Date.now() + 7 * 864e5)
    for (const t of await db.tournaments.where('date').between(day(), soon, true, true).toArray()) out.push({ text: `${t.name} is on ${t.date}`, to: '/tournaments' })
    if (!(await db.practice.toArray()).some(p => day(p.updated) === day())) out.push({ text: 'No drill yet today. Keep the streak alive.', to: '/drills' })
    if (!s.apiKey) out.push({ text: 'Add your Anthropic API key to turn on AI judging.', to: '/settings' })
    return out
  }, [s.apiKey]) ?? []
}
function Onboarding() {
  const s = useSettings()
  const [f, setF] = useState({ name: s.name, level: s.level, resolution: s.resolution, school: s.school, theme: s.theme })
  return <Modal title={`Welcome to ${BRAND.name}`} onClose={() => setSettings({ onboarded: true })}>
    <form className="col" onSubmit={e => { e.preventDefault(); setSettings({ ...f, onboarded: true }) }}>
      <p className="muted">Public Forum only. Everything is saved in this browser.</p>
      <label className="col">Display name<input autoFocus value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label className="col">Experience<select value={f.level} onChange={e => setF({ ...f, level: e.target.value })}><option value="novice">Novice</option><option value="varsity">Varsity</option><option value="toc">National circuit</option></select></label>
      <label className="col">Current resolution<textarea rows={2} value={f.resolution} onChange={e => setF({ ...f, resolution: e.target.value })} placeholder="Resolved: …" /></label>
      <label className="col">School or team (optional)<input value={f.school} onChange={e => setF({ ...f, school: e.target.value })} /></label>
      <label className="col">Appearance<select value={f.theme} onChange={e => setF({ ...f, theme: e.target.value as 'dark' | 'light' })}><option value="dark">Dark</option><option value="light">Light</option></select></label>
      <button className="primary">Start prepping</button>
    </form>
  </Modal>
}

export default function App() {
  const s = useSettings(); const loc = useLocation(); const nav = useNavigate()
  const [open, setOpen] = useState(false); const [collapsed, setCollapsed] = useState(false)
  const [palette, setPalette] = useState(false); const [notices, setNotices] = useState(false)
  const n = useNotices()
  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) } }
    // Cards cut with the browser extension arrive through its content script.
    const msg = async (e: MessageEvent) => {
      if (e.source !== window || e.origin !== location.origin || e.data?.source !== 'outweigh-ext' || e.data.type !== 'cards' || !Array.isArray(e.data.cards)) return
      const str = (v: unknown) => String(v ?? '').slice(0, 100000)
      await addCards(e.data.cards.slice(0, 200).map((c: Record<string, unknown>) => newCard({ tag: str(c.tag), cite: str(c.cite), author: str(c.author), date: str(c.date), source: str(c.source), url: str(c.url), body: str(c.body), origin: 'extension' })))
      window.postMessage({ source: 'outweigh-app', type: 'cards-saved' }, location.origin)
    }
    window.addEventListener('keydown', key); window.addEventListener('message', msg)
    window.postMessage({ source: 'outweigh-app', type: 'want-cards' }, location.origin)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('message', msg) }
  }, [])
  const crumb = ALL.find(a => a.to !== '/' && loc.pathname.startsWith(a.to))?.label ?? (loc.pathname === '/' ? 'Dashboard' : 'Not found')
  return (
    <div className={`app${collapsed ? ' collapsed' : ''}`}>
      <nav className={`side${open ? ' open' : ''}`} aria-label="Main">
        <div className="brand"><img src="./icon.svg" alt="" /><span>{BRAND.name}</span></div>
        {NAV.map(g => <div key={g.group}><h4>{g.group}</h4>{g.items.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'} title={label}><Icon size={15} /><span>{label}</span></NavLink>)}</div>)}
      </nav>
      <div>
        <header className="top">
          <button className="ghost only-mobile" aria-label="Open navigation" onClick={() => setOpen(o => !o)}><Menu size={16} /></button>
          <button className="ghost" aria-label="Collapse sidebar" onClick={() => setCollapsed(c => !c)}><PanelLeft size={15} /></button>
          <div className="crumbs">{BRAND.name} / {crumb}</div>
          <button onClick={() => setPalette(true)} aria-label="Search everything"><Search size={13} />Search<kbd>⌘K</kbd></button>
          <button className="ghost" aria-label={`Notifications (${n.length})`} onClick={() => setNotices(true)}><Bell size={15} />{n.length > 0 && <span className="tag">{n.length}</span>}</button>
          <button className="ghost" aria-label="Toggle theme" onClick={() => setSettings({ theme: s.theme === 'dark' ? 'light' : 'dark' })}>{s.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}</button>
          <button className="ghost" aria-label="Profile" onClick={() => nav('/settings')}>{(s.name || 'Me').slice(0, 14)}</button>
        </header>
        <main>
          <Suspense fallback={<div className="page"><Spinner label="Loading…" /></div>}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/library" element={<Library />} />
              <Route path="/cutter" element={<Cutter />} />
              <Route path="/cases" element={<Docs kind="case" />} />
              <Route path="/blocks" element={<Docs kind="block" />} />
              <Route path="/cases/:id" element={<DocEdit key={loc.pathname} />} />
              <Route path="/blocks/:id" element={<DocEdit key={loc.pathname} />} />
              <Route path="/rhetoric" element={<Rhetoric />} />
              <Route path="/flow" element={<Flow />} />
              <Route path="/flow/:id" element={<Flow key={loc.pathname} />} />
              <Route path="/timer" element={<TimerPage />} />
              <Route path="/tournaments" element={<Tournaments />} />
              <Route path="/wiki" element={<Wiki />} />
              <Route path="/lookup" element={<Wiki lookup />} />
              <Route path="/breaks" element={<Breaks />} />
              <Route path="/bracket" element={<Bracket />} />
              <Route path="/drills" element={<Drills />} />
              <Route path="/speech-review" element={<Reviews kind="speech" />} />
              <Route path="/case-review" element={<Reviews kind="case" />} />
              <Route path="/learn" element={<Learn />} />
              <Route path="/games" element={<Games />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/ideas" element={<Misc page="ideas" />} />
              <Route path="/help" element={<Misc page="help" />} />
              <Route path="*" element={<div className="page">Page not found. <Link to="/">Go to dashboard</Link></div>} />
            </Routes>
          </Suspense>
        </main>
      </div>
      {palette && <Palette onClose={() => setPalette(false)} />}
      {notices && <Notices onClose={() => setNotices(false)} />}
      {!s.onboarded && <Onboarding />}
    </div>
  )
}
