import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Editor as TipTap } from '@tiptap/react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import Editor from '../components/Editor'
import { db, saveVersion, type Doc } from '../db'
import { Empty, Modal, Page, Spinner, useTask } from '../components/ui'
import { cardHtml, clean } from '../lib/cards'
import { htmlToDocx, printHtml } from '../lib/files'
import { search, syncIndex } from '../lib/search'
import { ask, doc as docBlock } from '../lib/ai'
import { download, esc, fmtTime, speakSeconds, stripTags, words } from '../lib/util'
import { RESPONSE_TYPES } from '../lib/templates'
import { useSettings } from '../lib/settings'

/** Split on H2 so whole contentions can be reordered. */
function sections(html: string) {
  const parts = html.split(/(?=<h2[\s>])/)
  return { intro: parts[0]?.startsWith('<h2') ? '' : parts.shift() ?? '', secs: parts }
}
const AIDS = {
  'Find missing warrants': 'Identify claims that lack a warrant. Quote each and say what warrant is missing.',
  'Attack my links': 'Identify the weakest links and internal links and why.',
  'Likely responses': 'List the most likely opposing responses and a suggested way to frontline each.',
  'Weighing ideas': 'Suggest weighing mechanisms that fit these impacts.',
  'Research gaps': 'Recommend what evidence to go find. Describe it; do not invent any source.',
}

export default function DocEdit() {
  const { id = '' } = useParams(); const s = useSettings()
  const initial = useLiveQuery(async () => (await db.docs.get(id)) ?? null, [id])
  const [d, setD] = useState<Doc | null>(null)
  const editor = useRef<TipTap | null>(null); const [saved, setSaved] = useState(true)
  const [q, setQ] = useState(''); const [ai, setAi] = useState(''); const [history, setHistory] = useState(false)
  const cards = useLiveQuery(() => db.cards.filter(c => !c.archived).toArray()) ?? []
  const versions = useLiveQuery(() => db.versions.where('ref').equals(id).reverse().sortBy('updated'), [id]) ?? []
  const task = useTask(); const latest = useRef<Doc | null>(null)
  useEffect(() => { if (initial && !d) { setD(initial); latest.current = initial } }, [initial])
  const change = (p: Partial<Doc>) => setD(x => { const n = { ...x!, ...p, updated: Date.now() }; latest.current = n; setSaved(false); return n })
  useEffect(() => {
    if (!d || saved) return
    const t = setTimeout(() => db.docs.put(latest.current!).then(() => setSaved(true)), 400)
    return () => clearTimeout(t)
  }, [d, saved])
  // flush on leave, and keep a snapshot
  useEffect(() => () => { const x = latest.current; if (x) { db.docs.put(x); saveVersion(x.id, x.title, x.html) } }, [])
  if (initial === undefined) return <Page title="Loading"><Spinner /></Page>
  if (!d) return <Page title="Not found"><Link to="/cases">Back</Link></Page>
  const setHtml = (html: string) => { change({ html }); editor.current?.commands.setContent(html, { emitUpdate: false }) }
  const plain = stripTags(d.html); const wc = words(plain)
  const { intro, secs } = sections(d.html)
  const move = (i: number, j: number) => { if (j < 0 || j >= secs.length) return; const n = [...secs]; const [x] = n.splice(i, 1); n.splice(j, 0, x); setHtml(intro + n.join('')) }
  syncIndex(cards)
  const byId = new Map(cards.map(c => [c.id, c]))
  const found = (q.trim() ? search(q).map(h => byId.get(h.id)!).filter(Boolean) : cards).slice(0, 8)
  const insert = (html: string) => editor.current?.chain().focus().insertContent(clean(html)).run()
  const help = (label: string, instruction: string) => task.run(async () => {
    setAi('')
    await ask({ system: 'You are an expert Public Forum coach. Your output is coaching suggestions, clearly not evidence. Be concrete and brief. Quote the part of the case you are talking about.', prompt: `${instruction}\nResolution: ${s.resolution}\n${docBlock(d.title, plain)}`, onText: setAi, effort: 'low' })
  })
  const brainstorm = () => task.run(async () => {
    const sel = editor.current?.state.selection; const picked = sel ? editor.current!.state.doc.textBetween(sel.from, sel.to, ' ') : ''
    const target = picked || d.against; if (!target) throw new Error('Fill in “Answering” or select an argument in the editor first.')
    setAi('')
    await ask({ system: 'You are a Public Forum coach brainstorming responses. These are analytic ideas, not evidence; never cite a source.', prompt: `Brainstorm responses to: ${target}\nCover whichever of these apply: ${RESPONSE_TYPES.join(', ')}. For each, give a one-line tag and one-sentence warrant.`, onText: setAi, effort: 'low' })
  })
  return (
    <Page wide title={d.kind === 'case' ? 'Case' : 'Blockfile'} actions={<>
      <span className="muted small" role="status">{saved ? 'Saved' : 'Saving…'}</span>
      <button onClick={async () => { await saveVersion(d.id, d.title, d.html); setHistory(true) }}>History</button>
      <button onClick={() => task.run(async () => download(`${d.title}.docx`, await htmlToDocx(d.title, d.html)))}>DOCX</button>
      <button onClick={() => printHtml(d.title, d.html)}>Print / PDF</button>
      <button onClick={() => download(`${d.title}.html`, `<!doctype html><meta charset="utf-8"><title>${esc(d.title)}</title>${clean(d.html)}`, 'text/html')}>HTML</button></>}>
      <div className="split">
        <div className="col">
          <div className="row">
            <input className="grow" aria-label="Title" value={d.title} onChange={e => change({ title: e.target.value })} />
            <select aria-label="Side" value={d.side} onChange={e => change({ side: e.target.value as Doc['side'] })}><option value="pro">Pro</option><option value="con">Con</option></select>
            {d.kind === 'block' && <input aria-label="Answering" placeholder="Answering (A2)" value={d.against} onChange={e => change({ against: e.target.value })} />}
          </div>
          <p className="muted small">{wc} words · about {fmtTime(speakSeconds(wc, s.wpm) * 1000)} at {s.wpm} wpm{d.kind === 'case' && speakSeconds(wc, s.wpm) > 240 ? ' — over the 4:00 constructive' : ''}</p>
          <Editor value={d.html} onChange={html => change({ html })} onReady={e => { editor.current = e }} label={d.kind === 'case' ? 'Case text' : 'Block text'} />
        </div>
        <div className="col">
          {secs.length > 1 && <div className="panel"><h2>Sections</h2>{secs.map((x, i) => <div className="item" key={i} draggable onDragStart={e => e.dataTransfer.setData('sec', String(i))} onDragOver={e => e.preventDefault()} onDrop={e => { const from = e.dataTransfer.getData('sec'); if (from) move(+from, i) }}>
            <span className="title">{stripTags(/<h2[^>]*>(.*?)<\/h2>/s.exec(x)?.[1] ?? 'Section')}</span>
            <button className="ghost" aria-label="Move section up" onClick={() => move(i, i - 1)}><ArrowUp size={13} /></button>
            <button className="ghost" aria-label="Move section down" onClick={() => move(i, i + 1)}><ArrowDown size={13} /></button></div>)}</div>}
          <div className="panel col"><h2>Insert evidence</h2>
            <input aria-label="Search evidence to insert" placeholder="Search your library…" value={q} onChange={e => setQ(e.target.value)} />
            {found.map(c => <div className="item" key={c.id}><span className="title" title={c.cite}>{c.tag}</span><button onClick={() => insert(cardHtml(c))}>Insert</button></div>)}
            {!found.length && <Empty>No cards yet. <Link to="/library">Import some</Link>.</Empty>}
          </div>
          <div className="panel col"><h2>AI coach <span className="tag">suggestions, not evidence</span></h2>
            <div className="row">{Object.entries(AIDS).map(([k, v]) => <button key={k} disabled={task.busy} onClick={() => help(k, v)}>{k}</button>)}<button disabled={task.busy} onClick={brainstorm}>Brainstorm responses</button></div>
            {task.status}
            {ai && <div className="note" style={{ whiteSpace: 'pre-wrap', maxHeight: 360, overflow: 'auto' }}>{ai}</div>}
          </div>
        </div>
      </div>
      {history && <Modal title="Version history" onClose={() => setHistory(false)}>
        {!versions.length && <Empty>No versions yet.</Empty>}
        {versions.map(v => <div className="item" key={v.id}><span className="title">{new Date(v.updated).toLocaleString()} · {words(stripTags(v.html))} words</span><button onClick={async () => { await saveVersion(d.id, d.title, d.html); setHtml(v.html); setHistory(false) }}>Restore</button></div>)}
      </Modal>}
    </Page>
  )
}
