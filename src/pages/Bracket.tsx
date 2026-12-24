import { useState } from 'react'
import { Empty, Page } from '../components/ui'
import { firstRound, playOut, roundName, seed, type Entry } from '../lib/bracket'
import { download } from '../lib/util'

const SAMPLE = 'DEMO Team A, Demo North, 6, 57.9\nDEMO Team B, Demo North, 5, 58.4\nDEMO Team C, Demo East, 5, 57.2\nDEMO Team D, Demo West, 4, 57.8\nDEMO Team E, Demo South, 4, 57.1\nDEMO Team F, Demo East, 4, 56.6'
export default function Bracket() {
  const [text, setText] = useState(localStorage.getItem('outweigh.bracket') ?? ''); const [size, setSize] = useState(0); const [avoid, setAvoid] = useState(true); const [manual, setManual] = useState(false)
  const [picks, setPicks] = useState<Record<string, number>>({}); const [actual, setActual] = useState('')
  const edit = (v: string) => { setText(v); setPicks({}); localStorage.setItem('outweigh.bracket', v) }
  const entries: Entry[] = text.split('\n').filter(l => l.trim()).slice(0, 128).map(l => { const [name, school = '', wins = '0', speaks = '0'] = l.split(/\t|,/).map(x => x.trim()); return { name, school, wins: +wins || 0, speaks: +speaks || 0 } })
  const ordered = manual ? entries : seed(entries)
  const seeded = size ? ordered.slice(0, size) : ordered
  const rounds = seeded.length > 1 ? playOut(firstRound(seeded, avoid), picks) : []
  const n = (e: Entry | null) => (e ? `${seeded.indexOf(e) + 1}. ${e.name}` : '—')
  const out = () => rounds.map((r, i) => `${roundName(r.length * 2)}\n${r.map(([a, b]) => `  ${n(a)} vs ${b ? n(b) : i === 0 ? 'bye' : '—'}`).join('\n')}`).join('\n\n')
  const official = actual.split('\n').map(x => x.trim().toLowerCase()).filter(Boolean)
  const projected = rounds[0]?.map(([a, b]) => `${a?.name} v ${b?.name ?? 'bye'}`) ?? []
  const matched = rounds[0]?.filter(([a, b]) => official.some(l => a && l.includes(a.name.toLowerCase()) && (!b || l.includes(b.name.toLowerCase())))).length
  return <Page wide title="Bracket Predictor" actions={<span className="tag warn">Unofficial projection</span>}>
    <div className="col">
      <textarea rows={6} aria-label="Teams" placeholder="One team per line: Name, School, Wins, Speaker points" value={text} onChange={e => edit(e.target.value)} />
      <div className="row">
        <select aria-label="Break size" value={size} onChange={e => { setSize(+e.target.value); setPicks({}) }}><option value={0}>All teams listed</option>{[2, 4, 8, 16, 32, 64].map(x => <option key={x} value={x}>{roundName(x)} ({x})</option>)}</select>
        <label className="row small">Custom size<input type="number" min={0} max={128} style={{ width: 70 }} value={size} onChange={e => { setSize(+e.target.value); setPicks({}) }} /></label>
        <label className="row small"><input type="checkbox" checked={avoid} onChange={e => { setAvoid(e.target.checked); setPicks({}) }} />Avoid same-school openers</label>
        <label className="row small"><input type="checkbox" checked={manual} onChange={e => { setManual(e.target.checked); setPicks({}) }} />Seeds follow line order (manual)</label>
        <button onClick={() => edit(SAMPLE)}>Load demo data</button>
        <button disabled={!rounds.length} onClick={() => download('bracket-unofficial.txt', `UNOFFICIAL PROJECTION\n\n${out()}`)}>Export</button>
      </div>
      {!rounds.length && <Empty>Add at least two teams. Click a team in the bracket to advance it.</Empty>}
      <div className="bracket">{rounds.map((r, ri) => <div className="round" key={ri}><h3>{roundName(r.length * 2)}</h3>{r.map(([a, b], mi) => <div className="match" key={mi}>{[a, b].map((t, side) => <button key={side} disabled={!t || !a || !b} className={picks[`${ri}-${mi}`] === side ? 'on' : ''} onClick={() => setPicks(p => Object.fromEntries([...Object.entries(p).filter(([k]) => +k.split('-')[0] <= ri), [`${ri}-${mi}`, side]]))}>{t ? n(t) : ri === 0 ? 'bye' : '—'}</button>)}</div>)}</div>)}</div>
      {rounds.length > 0 && <div className="panel col"><h2>Compare with official pairings</h2><textarea rows={3} aria-label="Official pairings" placeholder="Paste official first-elim pairings, one match per line" value={actual} onChange={e => setActual(e.target.value)} />{official.length > 0 && <p>{matched} of {projected.length} projected matchups appear in the official list.</p>}</div>}
    </div>
  </Page>
}
