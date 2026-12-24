import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { Empty, Modal, Page, Spinner } from '../components/ui'
import { setSettings, useSettings } from '../lib/settings'
import { day, uid } from '../lib/util'
import { level, levelFloor, streak } from '../lib/judge'

const WIDGETS = ['Resolution', 'Progress', 'Tournaments', 'Cases', 'Evidence', 'Flows', 'Practice', 'Activity', 'Checklist']

export default function Dashboard() {
  const s = useSettings(); const [custom, setCustom] = useState(false); const [task, setTask] = useState('')
  const d = useLiveQuery(async () => ({
    cases: await db.docs.orderBy('updated').reverse().filter(x => x.kind === 'case').limit(5).toArray(),
    cards: await db.cards.orderBy('updated').reverse().filter(c => !c.archived).limit(5).toArray(),
    cardCount: await db.cards.count(), blockCount: await db.docs.where('kind').equals('block').count(), caseCount: await db.docs.where('kind').equals('case').count(),
    flows: await db.flows.orderBy('updated').reverse().limit(5).toArray(),
    practice: await db.practice.orderBy('updated').reverse().toArray(),
    tournaments: await db.tournaments.where('date').aboveOrEqual(day()).sortBy('date'),
    checklist: await db.tasks.where('kind').equals('checklist').toArray(),
  }))
  if (!d) return <Page title="Dashboard"><Spinner label="Loading…" /></Page>
  const xp = d.practice.reduce((a, p) => a + p.xp, 0); const lv = level(xp)
  const show = (w: string) => !s.hidden.includes(w)
  const rows = (items: { id: string; to: string; label: string; meta: string }[], empty: string, to: string) =>
    items.length ? <div className="list">{items.map(i => <div className="item" key={i.id}><Link className="title" to={i.to}>{i.label || 'Untitled'}</Link><span className="muted small">{i.meta}</span></div>)}</div> : <Empty><Link to={to}>{empty}</Link></Empty>
  const when = (t: number) => day(t).slice(5)
  const activity = [...d.cases.map(c => ({ id: c.id, t: c.updated, to: `/cases/${c.id}`, label: `Edited ${c.title}` })), ...d.flows.map(f => ({ id: f.id, t: f.updated, to: `/flow/${f.id}`, label: `Flowed ${f.title}` })), ...d.practice.slice(0, 5).map(p => ({ id: p.id, t: p.updated, to: '/drills', label: `Practised ${p.title}` }))].sort((a, b) => b.t - a.t).slice(0, 6)
  return (
    <Page title={s.name ? `Hi, ${s.name}` : 'Dashboard'} actions={<>
      <Link className="btn primary" to="/drills">Start a drill</Link><Link className="btn" to="/cutter">Cut a card</Link><Link className="btn" to="/flow">New flow</Link>
      <button onClick={() => setCustom(true)}>Customize</button></>}>
      <div className="grid">
        {show('Resolution') && <section className="panel"><h2>Current resolution</h2>{s.resolution ? <p>{s.resolution}</p> : <Empty><Link to="/settings">Set your resolution</Link></Empty>}</section>}
        {show('Progress') && <section className="panel"><h2>Progress</h2><div className="row"><span className="score">Lv {lv}</span><span className="muted grow">{xp} XP · {streak(d.practice.map(p => day(p.updated)), day())} day streak</span></div><div className="bar"><i style={{ width: `${Math.min(100, ((xp - levelFloor(lv)) / (levelFloor(lv + 1) - levelFloor(lv))) * 100)}%` }} /></div><p className="muted small">{d.caseCount} cases · {d.blockCount} blockfiles · {d.cardCount} cards</p></section>}
        {show('Tournaments') && <section className="panel"><h2>Upcoming tournaments</h2>{rows(d.tournaments.slice(0, 5).map(t => ({ id: t.id, to: '/tournaments', label: t.name, meta: t.date })), 'Add a tournament', '/tournaments')}</section>}
        {show('Cases') && <section className="panel"><h2>Edited cases</h2>{rows(d.cases.map(c => ({ id: c.id, to: `/cases/${c.id}`, label: c.title, meta: when(c.updated) })), 'Write your first case', '/cases')}</section>}
        {show('Evidence') && <section className="panel"><h2>Saved evidence</h2>{rows(d.cards.map(c => ({ id: c.id, to: `/library?card=${c.id}`, label: c.tag, meta: c.author })), 'Import or cut a card', '/library')}</section>}
        {show('Flows') && <section className="panel"><h2>Recent flows</h2>{rows(d.flows.map(f => ({ id: f.id, to: `/flow/${f.id}`, label: f.title, meta: when(f.updated) })), 'Open a flow sheet', '/flow')}</section>}
        {show('Practice') && <section className="panel"><h2>Practice history</h2>{rows(d.practice.slice(0, 5).map(p => ({ id: p.id, to: '/drills', label: p.title, meta: `${p.score}/100` })), 'Run your first drill', '/drills')}</section>}
        {show('Activity') && <section className="panel"><h2>Recent activity</h2>{rows(activity.map(a => ({ id: a.id, to: a.to, label: a.label, meta: when(a.t) })), 'Activity shows up as you work', '/cases')}</section>}
        {show('Checklist') && <section className="panel"><h2>Prep checklist</h2>
          {d.checklist.map(t => <div className="item" key={t.id}><input type="checkbox" aria-label={t.text} checked={!!t.done} onChange={() => db.tasks.update(t.id, { done: t.done ? 0 : 1 })} /><span className="title" style={{ textDecoration: t.done ? 'line-through' : undefined }}>{t.text}</span><button className="ghost" onClick={() => db.tasks.delete(t.id)}>Remove</button></div>)}
          <form className="row" onSubmit={e => { e.preventDefault(); if (task.trim()) db.tasks.add({ id: uid(), kind: 'checklist', text: task.trim(), done: 0, updated: Date.now() }); setTask('') }}><input className="grow" aria-label="New checklist item" placeholder="Add an item" value={task} onChange={e => setTask(e.target.value)} /><button>Add</button></form>
        </section>}
      </div>
      {custom && <Modal title="Dashboard widgets" onClose={() => setCustom(false)}>{WIDGETS.map(w => <label className="row" key={w}><input type="checkbox" checked={show(w)} onChange={() => setSettings({ hidden: show(w) ? [...s.hidden, w] : s.hidden.filter(x => x !== w) })} />{w}</label>)}</Modal>}
    </Page>
  )
}
