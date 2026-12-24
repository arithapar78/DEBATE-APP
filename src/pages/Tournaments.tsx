import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Judge, type Tournament } from '../db'
import { Empty, Page, useTask } from '../components/ui'
import { ask, doc } from '../lib/ai'
import { day, uid } from '../lib/util'

const link = (u: string) => (/^https?:\/\//.test(u) ? <a href={u} target="_blank" rel="noreferrer">source</a> : null)
export default function Tournaments() {
  const list = useLiveQuery(() => db.tournaments.orderBy('date').reverse().toArray()) ?? []
  const judges = useLiveQuery(() => db.judges.orderBy('updated').reverse().toArray()) ?? []
  const [id, setId] = useState(''); const [q, setQ] = useState(''); const task = useTask()
  const [nt, setNt] = useState({ name: '', date: day(), url: '' })
  const [j, setJ] = useState({ name: '', url: '', paradigm: '' })
  const t = list.find(x => x.id === id) ?? list[0]
  const save = (p: Partial<Tournament>) => db.tournaments.update(t.id, { ...p, updated: Date.now() })
  const rows = (t?.entries ?? '').split('\n').map(l => l.split(/\t|,/).map(c => c.trim())).filter(r => r.some(Boolean)).filter(r => r.join(' ').toLowerCase().includes(q.toLowerCase()))
  const [sort, setSort] = useState(0)
  const summarize = (x: Judge) => task.run(async () => {
    const summary = await ask({ system: 'You summarize a PF judge paradigm. Use only what it says. For each heading write "Not stated" if absent: Style, Speed, Evidence, Weighing, Theory, Kritiks, Other instructions. Then one line on how to adapt.', prompt: doc(`paradigm of ${x.name}`, x.paradigm), effort: 'low' })
    await db.judges.update(x.id, { summary, updated: Date.now() })
  })
  return <Page title="Tournament Scout" actions={<a className="btn" href="https://www.tabroom.com/index/index.mhtml" target="_blank" rel="noreferrer">Open Tabroom</a>}>
    <div className="col">
      <div className="note">Tabroom offers no public API and blocks other websites from reading it, so nothing is scraped. Copy an entry list, results table or paradigm from Tabroom and paste it here.</div>
      <form className="row" onSubmit={async e => { e.preventDefault(); const nid = uid(); await db.tournaments.add({ id: nid, ...nt, notes: '', entries: '', updated: Date.now() }); setId(nid); setNt({ name: '', date: day(), url: '' }) }}>
        <input required aria-label="Tournament name" placeholder="Tournament name" value={nt.name} onChange={e => setNt({ ...nt, name: e.target.value })} />
        <input type="date" aria-label="Date" required value={nt.date} onChange={e => setNt({ ...nt, date: e.target.value })} />
        <input type="url" aria-label="Tabroom URL" placeholder="Tabroom URL" value={nt.url} onChange={e => setNt({ ...nt, url: e.target.value })} />
        <button className="primary">Add tournament</button></form>
      {!list.length && <Empty>No tournaments yet.</Empty>}
      <div className="row">{list.map(x => <button key={x.id} className={t?.id === x.id ? 'on' : ''} onClick={() => setId(x.id)}>{x.name} · {x.date}</button>)}</div>
      {t && <div className="panel col">
        <div className="row"><h2 className="grow">{t.name}</h2>{link(t.url)}<button className="danger" onClick={() => confirm('Delete this tournament?') && db.tournaments.delete(t.id)}>Delete</button></div>
        <textarea rows={2} aria-label="Notes" placeholder="Notes: schedule, rooms, rules…" value={t.notes} onChange={e => save({ notes: e.target.value })} />
        <textarea rows={5} aria-label="Entries or results" placeholder="Paste entries or results (tab or comma separated, one per line)" value={t.entries} onChange={e => save({ entries: e.target.value })} />
        {t.entries && <><input aria-label="Filter entries" placeholder="Search entries…" value={q} onChange={e => setQ(e.target.value)} />
          <div className="scrollx"><table><thead><tr>{Array.from({ length: Math.max(1, ...rows.map(r => r.length)) }, (_, i) => <th key={i}><button className="ghost" onClick={() => setSort(i)}>Column {i + 1}{sort === i ? ' ↓' : ''}</button></th>)}</tr></thead><tbody>{[...rows].sort((a, b) => (a[sort] ?? '').localeCompare(b[sort] ?? '', undefined, { numeric: true })).slice(0, 500).map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></div></>}
      </div>}
      <div className="panel col"><h2>Judges</h2>
        <form className="col" onSubmit={async e => { e.preventDefault(); await db.judges.add({ id: uid(), ...j, tournament: t?.name ?? '', summary: '', updated: Date.now() }); setJ({ name: '', url: '', paradigm: '' }) }}>
          <div className="row"><input required aria-label="Judge name" placeholder="Judge name" value={j.name} onChange={e => setJ({ ...j, name: e.target.value })} /><input className="grow" type="url" aria-label="Paradigm URL" placeholder="Paradigm URL" value={j.url} onChange={e => setJ({ ...j, url: e.target.value })} /></div>
          <textarea required rows={4} aria-label="Paradigm text" placeholder="Paste the published paradigm" value={j.paradigm} onChange={e => setJ({ ...j, paradigm: e.target.value })} />
          <div><button>Save judge</button></div></form>
        {task.status}
        {judges.map(x => <details key={x.id}><summary>{x.name} <span className="muted small">{x.tournament}</span></summary>
          <div className="row">{link(x.url)}<button disabled={task.busy} onClick={() => summarize(x)}>AI summary</button><button className="ghost danger" onClick={() => db.judges.delete(x.id)}>Delete</button></div>
          <div className="grid">{x.summary && <div className="note" style={{ whiteSpace: 'pre-wrap' }}>{x.summary}</div>}<div style={{ whiteSpace: 'pre-wrap' }}><strong>Original paradigm</strong><br />{x.paradigm}</div></div></details>)}
      </div>
    </div>
  </Page>
}
