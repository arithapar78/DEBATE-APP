import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Cell, type Flow as F, type Sheet } from '../db'
import { DOC_TYPES, Empty, FileButton, Modal, Page, Spinner, useTask } from '../components/ui'
import { MiniClock } from '../components/Clock'
import Editor from '../components/Editor'
import { blankRow, blankSheet, droppedCells, expand, parseShorthand } from '../lib/flow'
import { parseCards, clean } from '../lib/cards'
import { fileToHtml, htmlToDocx, printHtml } from '../lib/files'
import { columns, type Side } from '../lib/pf'
import { download, esc, stripTags, uid } from '../lib/util'
import { useSettings } from '../lib/settings'

function FlowList() {
  const nav = useNavigate(); const task = useTask()
  const flows = useLiveQuery(() => db.flows.orderBy('updated').reverse().toArray())
  const create = async (p: Partial<F> = {}) => {
    const f: F = { id: uid(), title: `Round ${new Date().toLocaleDateString()}`, first: 'pro', sheets: [blankSheet('Pro case'), blankSheet('Con case')], notes: '', updated: Date.now(), ...p }
    await db.flows.add(f); nav(`/flow/${f.id}`)
  }
  return <Page title="Live Flow" actions={<>
    <FileButton accept=".json" onFiles={x => task.run(async () => { const j = JSON.parse(await x[0].text()) as F; if (!Array.isArray(j.sheets)) throw new Error('Not a flow export.'); await create({ title: String(j.title), first: j.first === 'con' ? 'con' : 'pro', sheets: j.sheets, notes: String(j.notes ?? '') }) })}>Import flow</FileButton>
    <button onClick={() => create({ first: 'con' })}>New flow (Con first)</button><button className="primary" onClick={() => create()}>New flow (Pro first)</button></>}>
    {task.status}
    <div className="panel list">{flows && !flows.length && <Empty>No flows yet.</Empty>}{flows?.map(f => <div className="item" key={f.id}><Link className="title" to={`/flow/${f.id}`}>{f.title}</Link><span className="muted small">{new Date(f.updated).toLocaleString()}</span>
      <button className="ghost" title="Keeps constructives only, as a preflow" onClick={() => create({ title: `${f.title} (preflow)`, first: f.first, sheets: f.sheets.map(s => ({ ...s, id: uid(), rows: s.rows.map(r => ({ ...r, id: uid(), cells: Object.fromEntries(Object.entries(r.cells).filter(([k]) => +k < 2)) })) })) })}>Use as preflow</button>
      <button className="ghost" onClick={() => create({ ...f, id: uid(), title: `${f.title} (copy)`, updated: Date.now() })}>Duplicate</button>
      <button className="ghost danger" onClick={() => confirm(`Delete “${f.title}”?`) && db.flows.delete(f.id)}>Delete</button></div>)}</div>
  </Page>
}

function FlowSheet({ id }: { id: string }) {
  const s = useSettings()
  const [flow, setFlow] = useState<F | null | undefined>()
  const [tab, setTab] = useState(0); const [find, setFind] = useState(''); const [split, setSplit] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set()); const [roadmap, setRoadmap] = useState<string[]>([])
  const [picker, setPicker] = useState<{ row: string; col: number } | null>(null); const [pq, setPq] = useState('')
  const [focus, setFocus] = useState<{ row: string; col: number } | null>(null)
  const [docHtml, setDocHtml] = useState<string | null>(null); const docRef = useRef('')
  const past = useRef<Sheet[][]>([]); const future = useRef<Sheet[][]>([]); const lastKey = useRef(''); const latest = useRef<F | null>(null)
  const map = useMemo(() => parseShorthand(s.shorthand), [s.shorthand])
  const cards = useLiveQuery(() => db.cards.filter(c => !c.archived).toArray()) ?? []
  const docs = useLiveQuery(() => db.docs.filter(d => d.kind !== 'speech').toArray()) ?? []
  const task = useTask()
  const docId = `flow-${id}`
  useEffect(() => {
    db.flows.get(id).then(f => { latest.current = f ?? null; setFlow(f ?? null) })
    db.docs.get(docId).then(d => { docRef.current = d?.html ?? ''; setDocHtml(docRef.current) })
  }, [id, docId])
  // write-through: every change is persisted immediately, so a refresh or crash mid-round loses nothing
  const save = (p: Partial<F>) => { const n = { ...latest.current!, ...p, updated: Date.now() }; latest.current = n; setFlow(n); db.flows.put(n) }
  const saveDoc = (html: string) => { docRef.current = html; db.docs.put({ id: docId, kind: 'speech', title: `${latest.current!.title} speech doc`, side: 'pro', html, category: '', against: '', updated: Date.now() }) }
  if (flow === undefined || docHtml === null) return <Page title="Flow"><Spinner label="Loading…" /></Page>
  if (!flow) return <Page title="Flow not found"><Link to="/flow">All flows</Link></Page>
  const cols = columns(flow.first); const sheet = flow.sheets[Math.min(tab, flow.sheets.length - 1)]
  const dropped = droppedCells(sheet, cols.map(c => c.side))
  /** key groups consecutive typing in one cell into a single undo step */
  const commit = (sheets: Sheet[], key = '') => {
    if (!key || key !== lastKey.current) { past.current.push(latest.current!.sheets); if (past.current.length > 200) past.current.shift() }
    lastKey.current = key; future.current = []; save({ sheets })
  }
  const setRows = (rows: Sheet['rows'], key = '') => commit(latest.current!.sheets.map(x => (x.id === sheet.id ? { ...x, rows } : x)), key)
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(latest.current!.sheets); lastKey.current = ''; save({ sheets: p }) } }
  const redo = () => { const n = future.current.pop(); if (n) { past.current.push(latest.current!.sheets); lastKey.current = ''; save({ sheets: n }) } }
  const setCell = (row: string, col: number, p: Partial<Cell>, key = '') => {
    const rows = latest.current!.sheets.find(x => x.id === sheet.id)!.rows
    setRows(rows.map(r => (r.id === row ? { ...r, cells: { ...r.cells, [col]: { ...(r.cells[col] ?? { text: '' }), ...p } } } : r)), key)
  }
  const go = (row: string, col: number) => setTimeout(() => (document.querySelector(`[data-cell="${row}:${col}"]`) as HTMLElement | null)?.focus())
  const addRow = (after: string | null, col: number, depth = 0) => {
    const rows = [...sheet.rows]; const r = blankRow(depth)
    rows.splice(after ? rows.findIndex(x => x.id === after) + 1 : rows.length, 0, r); setRows(rows); go(r.id, col)
  }
  // rows hidden under a collapsed parent
  let hideBelow = Infinity
  const visible = sheet.rows.filter(r => {
    if (r.depth > hideBelow) return false
    hideBelow = collapsed.has(r.id) ? r.depth : Infinity
    return true
  })
  const key = (e: React.KeyboardEvent, row: Sheet['rows'][number], col: number) => {
    const mod = e.ctrlKey || e.metaKey; const i = visible.findIndex(r => r.id === row.id)
    const stop = () => e.preventDefault()
    if (mod && e.key.toLowerCase() === 'z') { stop(); if (e.shiftKey) redo(); else undo() }
    else if (mod && e.key.toLowerCase() === 'y') { stop(); redo() }
    else if (mod && e.key.toLowerCase() === 'e') { stop(); setPicker({ row: row.id, col }); setPq('') }
    else if (mod && e.key.toLowerCase() === 'd') { stop(); const order = ['', 'extended', 'turned', 'dropped', 'kicked'] as const; setCell(row.id, col, { status: order[(order.indexOf(row.cells[col]?.status ?? '') + 1) % order.length] }) }
    else if (mod && e.key === 'Enter') { stop(); addRow(null, col) }
    else if (e.key === 'Enter' && !e.shiftKey) { stop(); if (visible[i + 1]) go(visible[i + 1].id, col); else addRow(row.id, col) }
    else if (mod && e.key === ']') { stop(); addRow(row.id, col, row.depth + 1) }
    else if (mod && e.key === 'Backspace' && !Object.values(row.cells).some(c => c.text) && sheet.rows.length > 1) { stop(); setRows(sheet.rows.filter(r => r.id !== row.id)); if (visible[i - 1]) go(visible[i - 1].id, col) }
    else if (e.altKey && e.key.startsWith('Arrow')) { stop(); const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; const r = visible[i + dr]; if (r) go(r.id, Math.max(0, Math.min(cols.length - 1, col + dc))) }
  }
  const toDoc = (html: string) => { const next = docRef.current + clean(html); saveDoc(next); setDocHtml(next); setSplit(true) }
  const rowHtml = (r: Sheet['rows'][number]) => {
    const filled = Object.entries(r.cells).filter(([, c]) => c.text.trim())
    const ev = filled.map(([, c]) => c.evidence ?? '').join('')
    return `<h3>${esc(filled[0]?.[1].text ?? '')}</h3>${filled.slice(1).map(([k, c]) => `<p><strong>${cols[+k].label}:</strong> ${esc(c.text)}</p>`).join('')}${ev}`
  }
  const importCase = (html: string, side: Side) => {
    const col = cols.findIndex(c => c.side === side)
    const heads = parseCards(html).map(c => c.tag).filter(t => t.length < 200).slice(0, 40)
    if (!heads.length) throw new Error('No headings or tags found to preflow.')
    const rows = heads.map(t => ({ ...blankRow(), cells: { [col]: { text: t } } }))
    const keep = sheet.rows.filter(r => Object.values(r.cells).some(c => c.text))
    setRows([...keep, ...rows, blankRow(), blankRow()])
  }
  const tableHtml = () => latest.current!.sheets.map(x => `<h2>${esc(x.name)}</h2>${x.rows.filter(r => Object.values(r.cells).some(c => c.text)).map(rowHtml).join('')}`).join('')
  const csv = () => [cols.map(c => c.label), ...sheet.rows.map(r => cols.map((_, i) => r.cells[i]?.text ?? ''))].map(l => l.map(v => `"${(/^[=+\-@]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`).join(',')).join('\n')
  const pickQ = pq.toLowerCase()
  const blockHits = docs.flatMap(d => parseCards(d.html).map((c, i) => ({ key: d.id + i, label: `${d.title} · ${c.tag}`, tag: c.tag, html: `<h4>${esc(c.tag)}</h4>${c.cite ? `<p><strong>${esc(c.cite)}</strong></p>` : ''}${c.body}` })))
  const picks = [...cards.map(c => ({ key: c.id, label: `Card · ${c.tag}`, tag: c.tag, html: `<h4>${esc(c.tag)}</h4><p><strong>${esc(c.cite)}</strong></p>${c.body}` })), ...blockHits]
    .filter(x => `${x.label} ${stripTags(x.html)}`.toLowerCase().includes(pickQ)).slice(0, 25)
  return (
    <Page wide title="Flow" actions={<>
      <MiniClock label="Pro prep" minutes={s.prepMin} /><MiniClock label="Con prep" minutes={s.prepMin} /><MiniClock label="CX" minutes={3} />
      <button onClick={undo}>Undo</button><button onClick={redo}>Redo</button>
      <button className={split ? 'on' : ''} onClick={() => setSplit(x => !x)}>Speech doc</button></>}>
      <div className="col">
        <div className="row">
          <input aria-label="Flow title" value={flow.title} onChange={e => save({ title: e.target.value })} />
          {flow.sheets.map((x, i) => <button key={x.id} className={i === tab ? 'on' : ''} onClick={() => setTab(i)} onDoubleClick={() => { const n = prompt('Sheet name', x.name); if (n) commit(flow.sheets.map(y => (y.id === x.id ? { ...y, name: n } : y))) }}>{x.name}</button>)}
          <button onClick={() => { commit([...flow.sheets, blankSheet(`Sheet ${flow.sheets.length + 1}`)]); setTab(flow.sheets.length) }}>+ Sheet</button>
          <input className="grow" aria-label="Find argument" placeholder="Find an argument…" value={find} onChange={e => setFind(e.target.value)} />
        </div>
        <div className="row small">
          {(['pro', 'con'] as const).map(side => <FileButton key={side} accept={DOC_TYPES} onFiles={f => task.run(async () => { importCase(await fileToHtml(f[0]), side) })}>Preflow {side} from file</FileButton>)}
          <select aria-label="Preflow from saved case" value="" onChange={e => { const d = docs.find(x => x.id === e.target.value); if (d) task.run(async () => { importCase(d.html, d.side) }) }}><option value="">Preflow a saved case…</option>{docs.filter(d => d.kind === 'case').map(d => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
          <button onClick={() => download(`${flow.title}.json`, JSON.stringify(flow, null, 2), 'application/json')}>Export JSON</button>
          <button onClick={() => download(`${flow.title}-${sheet.name}.csv`, csv(), 'text/csv')}>CSV</button>
          <button onClick={() => task.run(async () => download(`${flow.title}.docx`, await htmlToDocx(flow.title, tableHtml())))}>DOCX</button>
          <button onClick={() => printHtml(flow.title, tableHtml())}>Print</button>
        </div>
        {task.status}
        {roadmap.length > 0 && <div className="panel row"><strong>Roadmap:</strong>{roadmap.map((r, i) => { const row = sheet.rows.find(x => x.id === r); return <span className="tag" key={r}>{i + 1}. {Object.values(row?.cells ?? {}).find(c => c.text)?.text.slice(0, 40) ?? '…'}</span> })}<button onClick={() => toDoc(`<h2>Speech doc</h2>${roadmap.map(r => sheet.rows.find(x => x.id === r)).filter(Boolean).map(r => rowHtml(r!)).join('')}`)}>Build doc from roadmap</button><button onClick={() => setRoadmap([])}>Clear</button></div>}
        <div style={split ? { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(440px,1fr))', alignItems: 'start' } : undefined}>
          <div className="scrollx">
            <table className="flow" style={{ marginBottom: 8 }}>
              <thead><tr><th style={{ width: 62 }}></th>{cols.map(c => <th key={c.label} className={c.side}>{c.label}</th>)}</tr></thead>
              <tbody>{visible.map(r => {
                const kids = sheet.rows[sheet.rows.findIndex(x => x.id === r.id) + 1]?.depth > r.depth
                return <tr key={r.id}>
                  <td style={{ paddingLeft: 2 + r.depth * 8, whiteSpace: 'nowrap' }}>
                    <input type="checkbox" aria-label="Add to roadmap" checked={roadmap.includes(r.id)} onChange={() => setRoadmap(x => (x.includes(r.id) ? x.filter(y => y !== r.id) : [...x, r.id]))} />
                    {kids && <button className="ghost" aria-label="Collapse or expand" onClick={() => setCollapsed(c => { const n = new Set(c); if (!n.delete(r.id)) n.add(r.id); return n })}>{collapsed.has(r.id) ? '▸' : '▾'}</button>}
                  </td>
                  {cols.map((c, i) => {
                    const cell = r.cells[i]; const drop = dropped.has(`${r.id}:${i}`)
                    const hit = find && cell?.text.toLowerCase().includes(find.toLowerCase())
                    return <td key={i} className={`${c.side === 'pro' ? 'proc' : 'conc'}${drop ? ' drop' : ''}${cell?.status ? ` st-${cell.status}` : ''}`} style={hit ? { background: 'var(--mark)' } : undefined} title={[drop ? 'No answer flowed yet' : '', cell?.status, cell?.evidence ? stripTags(cell.evidence).slice(0, 300) : ''].filter(Boolean).join(' · ') || undefined}>
                      <textarea rows={1} data-cell={`${r.id}:${i}`} aria-label={`${c.label}, row ${sheet.rows.indexOf(r) + 1}`} value={cell?.text ?? ''} onFocus={() => setFocus({ row: r.id, col: i })} onKeyDown={e => key(e, r, i)}
                        onChange={e => { const v = e.target.value; setCell(r.id, i, { text: v.endsWith(' ') ? expand(v, map) : v }, `${r.id}:${i}`) }} />
                      {cell?.evidence && <span className="tag">📎 card</span>}
                    </td>
                  })}
                </tr>
              })}</tbody>
            </table>
            <div className="row">
              <button onClick={() => addRow(null, focus?.col ?? 0)}>+ Argument</button>
              <button disabled={!focus} onClick={() => focus && toDoc(rowHtml(sheet.rows.find(x => x.id === focus.row) ?? sheet.rows[0]))}>Send argument to doc</button>
              <button disabled={!focus} onClick={() => { setPicker(focus); setPq('') }}>Insert card / block</button>
              <button onClick={() => toDoc(`<h2>Summary</h2>${sheet.rows.filter(r => Object.values(r.cells).some(c => c.status === 'extended' || c.status === 'turned')).map(rowHtml).join('')}`)}>Doc from extended</button>
            </div>
            <p className="muted small" style={{ marginTop: 6 }}><kbd>Enter</kbd> down · <kbd>Tab</kbd> right · <kbd>Alt</kbd>+arrows move · <kbd>Ctrl</kbd>+<kbd>]</kbd> branch a response · <kbd>Ctrl</kbd>+<kbd>D</kbd> status · <kbd>Ctrl</kbd>+<kbd>E</kbd> card/block · <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · amber outline = unanswered</p>
          </div>
          {split && <div className="col">
            <div className="row"><h2 className="grow">Speech document</h2><button onClick={() => task.run(async () => download(`${flow.title}-speech.docx`, await htmlToDocx(flow.title, docRef.current)))}>DOCX for SpeechDrop</button><button onClick={() => { saveDoc(''); setDocHtml('') }}>Clear</button></div>
            <Editor key={docHtml} value={docHtml} onChange={saveDoc} label="Speech document" />
          </div>}
        </div>
      </div>
      {picker && <Modal title="Insert card or block" onClose={() => { setPicker(null); go(picker.row, picker.col) }}>
        <input autoFocus aria-label="Search cards and blocks" placeholder="Search your cards and blockfiles…" value={pq} onChange={e => setPq(e.target.value)} />
        {!picks.length && <Empty>Nothing found.</Empty>}
        {picks.map(p => <div className="item" key={p.key}><span className="title">{p.label}</span><button onClick={() => { const cur = sheet.rows.find(r => r.id === picker.row)?.cells[picker.col]; setCell(picker.row, picker.col, { text: cur?.text ? `${cur.text}\n${p.tag}` : p.tag, evidence: (cur?.evidence ?? '') + clean(p.html) }); setPicker(null); go(picker.row, picker.col) }}>Insert</button></div>)}
      </Modal>}
    </Page>
  )
}
export default function Flow() {
  const { id } = useParams()
  return id ? <FlowSheet id={id} /> : <FlowList />
}
