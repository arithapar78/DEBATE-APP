import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Star, Upload } from 'lucide-react'
import { addCards, db, fromParsed, newCard, saveVersion, type Card } from '../db'
import { DOC_TYPES, Empty, FileButton, Modal, Page, useTask } from '../components/ui'
import { cardHtml, clean, fingerprint, parseCards } from '../lib/cards'
import { copyRich, fileToHtml, htmlToDocx, printHtml } from '../lib/files'
import { search, semantic, syncIndex } from '../lib/search'
import { download, stripTags, uid } from '../lib/util'
import { useSettings } from '../lib/settings'

const FIELDS = ['tag', 'cite', 'author', 'date', 'source', 'quals', 'url', 'folder', 'tags', 'resolution'] as const
const text = (c: Card) => `${c.tag}\n${c.cite}\n${c.url}\n\n${stripTags(c.body)}`

export default function Library() {
  const [params] = useSearchParams(); const s = useSettings()
  const cards = useLiveQuery(() => db.cards.orderBy('updated').reverse().toArray())
  const docs = useLiveQuery(() => db.docs.toArray()) ?? []
  const [q, setQ] = useState(params.get('q') ?? ''); const [sel, setSel] = useState(params.get('card') ?? '')
  const [f, setF] = useState({ folder: '', side: '', author: '', source: '', year: '', resolution: '', view: 'active', category: '' })
  const [ranked, setRanked] = useState<{ label: string; hits: { id: string; score: number }[] } | null>(null)
  const [edit, setEdit] = useState<Card | null>(null)
  const task = useTask()
  useEffect(() => { setQ(params.get('q') ?? ''); setSel(params.get('card') ?? '') }, [params])
  useEffect(() => setRanked(null), [q])
  const shown = useMemo(() => {
    if (!cards) return []
    syncIndex(cards)
    const byId = new Map(cards.map(c => [c.id, c]))
    const hits = ranked?.hits ?? (q.trim() ? search(q) : null)
    const top = hits?.[0]?.score || 1
    const base = hits ? hits.map(h => ({ c: byId.get(h.id)!, rel: ranked ? h.score : Math.round((h.score / top) * 100) })).filter(x => x.c) : cards.map(c => ({ c, rel: 0 }))
    const has = (v: string, n: string) => !n || v.toLowerCase().includes(n.toLowerCase())
    return base.filter(({ c }) => (f.view === 'archived' ? c.archived : !c.archived) && (f.view !== 'favorites' || c.favorite) && (!f.folder || c.folder === f.folder) && (!f.side || c.side === f.side) && has(c.author || c.cite, f.author) && has(c.source || c.cite, f.source) && has(`${c.date} ${c.cite}`, f.year) && has(c.resolution, f.resolution) && has(c.tags, f.category))
  }, [cards, q, f, ranked])
  if (!cards) return <Page title="Evidence Library">Loading…</Page>
  const folders = [...new Set(cards.map(c => c.folder).filter(Boolean))].sort()
  const cur = cards.find(c => c.id === sel)
  const update = (id: string, p: Partial<Card>) => db.cards.update(id, { ...p, updated: Date.now() })
  const importFiles = (files: File[]) => task.run(async () => {
    let added = 0, dupes = 0, empty = 0
    for (const file of files) {
      if (file.name.endsWith('.json')) {
        const list = JSON.parse(await file.text()) as Partial<Card>[]
        if (!Array.isArray(list)) throw new Error('Not a card export.')
        const r = await addCards(list.map(c => newCard({ ...c, id: uid(), body: clean(String(c.body ?? '')), origin: file.name }))); added += r.added; dupes += r.dupes; continue
      }
      const parsed = fromParsed(parseCards(await fileToHtml(file)), { origin: file.name, folder: file.name.replace(/\.\w+$/, ''), resolution: s.resolution })
      if (!parsed.length) empty++
      const r = await addCards(parsed); added += r.added; dupes += r.dupes
    }
    return `Imported ${added} cards, skipped ${dupes} duplicates.${empty ? ` ${empty} file(s) had no headings followed by text, so nothing was extracted.` : ''}`
  })
  const insert = async (card: Card, docId: string) => {
    const d = docs.find(x => x.id === docId); if (!d) return
    await saveVersion(d.id, d.title, d.html)
    await db.docs.update(d.id, { html: d.html + cardHtml(card), updated: Date.now() })
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const all = () => shown.map(x => cardHtml(x.c)).join('')
  return (
    <Page wide title="Evidence Library" actions={<>
      <Link className="btn" to="/cutter">Cut a card</Link>
      <FileButton accept={DOC_TYPES + ',.json'} multiple onFiles={importFiles}><Upload size={13} />Import files</FileButton>
      <button disabled={!shown.length} onClick={() => download('cards.json', JSON.stringify(shown.map(x => x.c), null, 2), 'application/json')}>Export JSON</button>
      <button disabled={!shown.length} onClick={() => task.run(async () => download('cards.docx', await htmlToDocx('Cards', all())))}>DOCX</button>
      <button disabled={!shown.length} onClick={() => printHtml('Cards', all())}>Print / PDF</button></>}>
      <div className="col">
        <form className="row" onSubmit={e => { e.preventDefault(); if (q.trim()) task.run(async () => { setRanked({ label: 'AI ranked', hits: await semantic(q, cards, false) }) }) }}>
          <input className="grow" aria-label="Search evidence" placeholder="Search an argument, e.g. “big-box stores increase market concentration”" value={q} onChange={e => setQ(e.target.value)} />
          <button className="primary" disabled={!q.trim() || task.busy}>AI search</button>
          <button type="button" disabled={!q.trim() || task.busy} onClick={() => task.run(async () => { setRanked({ label: 'Opposing evidence', hits: await semantic(q, cards, true) }) })}>Show opposing</button>
          {ranked && <button type="button" onClick={() => setRanked(null)}>Back to keyword</button>}
        </form>
        <div className="row">
          <select aria-label="View" value={f.view} onChange={set('view')}><option value="active">All cards</option><option value="favorites">Favorites</option><option value="archived">Archived</option></select>
          <select aria-label="Folder" value={f.folder} onChange={set('folder')}><option value="">All folders</option>{folders.map(x => <option key={x}>{x}</option>)}</select>
          <select aria-label="Side" value={f.side} onChange={set('side')}><option value="">Both sides</option><option value="pro">Pro</option><option value="con">Con</option></select>
          {(['author', 'source', 'year', 'resolution', 'category'] as const).map(k => <input key={k} style={{ width: 118 }} aria-label={`Filter by ${k}`} placeholder={k} value={f[k]} onChange={set(k)} />)}
          <span className="muted small">{shown.length} cards{ranked ? ` · ${ranked.label}` : ''}</span>
        </div>
        {task.status}
        <div className="split">
          <div className="panel list">
            {!shown.length && <Empty>{cards.length ? 'No cards match. Loosen a filter or try AI search.' : <>No evidence yet. Import a .docx blockfile, cut a card, or pull from <Link to="/wiki">openCaselist</Link>.</>}</Empty>}
            {shown.slice(0, 200).map(({ c, rel }) => <div className="item" key={c.id} draggable onDragStart={e => e.dataTransfer.setData('card', c.id)}>
              <button className="ghost" aria-label="Favorite" onClick={() => update(c.id, { favorite: c.favorite ? 0 : 1 })}><Star size={13} fill={c.favorite ? 'currentColor' : 'none'} /></button>
              <button className={`link title${sel === c.id ? ' on' : ''}`} onClick={() => setSel(c.id)}>{c.tag || 'Untitled'}</button>
              {rel > 0 && <span className="tag">{rel}% match</span>}<span className="muted small">{c.folder}</span></div>)}
          </div>
          <div className="col">
            {folders.length > 0 && <div className="panel"><h2>Folders</h2><p className="muted small">Drag a card onto a folder to move it.</p><div className="row">{folders.map(x => <button key={x} className={f.folder === x ? 'on' : ''} onClick={() => setF({ ...f, folder: f.folder === x ? '' : x })} onDragOver={e => e.preventDefault()} onDrop={e => update(e.dataTransfer.getData('card'), { folder: x })}>{x}</button>)}</div></div>}
            {cur ? <div className="panel col">
              <h2>{cur.tag}</h2>
              <p className="small">{cur.cite || <span className="warn">No citation recorded</span>}</p>
              <p className="small muted">{[cur.author, cur.date, cur.source, cur.quals].filter(Boolean).join(' · ')}</p>
              {/^https?:\/\//.test(cur.url) && <a className="small" href={cur.url} target="_blank" rel="noreferrer">Original source</a>}
              <p className="small muted">Provenance: {cur.origin}</p>
              <div className="cardbody" dangerouslySetInnerHTML={{ __html: clean(cur.body) }} />
              <div className="row">
                <button onClick={() => task.run(async () => { await copyRich(cardHtml(cur), text(cur)); return 'Copied with formatting.' })}>Copy</button>
                <button onClick={() => setEdit(cur)}>Edit</button>
                <button onClick={() => task.run(async () => { setQ(cur.tag); const hits = search(cur.tag).filter(h => h.id !== cur.id); setTimeout(() => setRanked({ label: 'Related cards', hits: hits.map(h => ({ id: h.id, score: Math.min(100, Math.round(h.score)) })) })) })}>Related</button>
                <button onClick={() => update(cur.id, { archived: cur.archived ? 0 : 1 })}>{cur.archived ? 'Restore' : 'Archive'}</button>
                <button onClick={() => download(`${cur.tag.slice(0, 40)}.html`, cardHtml(cur), 'text/html')}>HTML</button>
                <button className="danger" onClick={() => confirm('Delete this card permanently?') && db.cards.delete(cur.id)}>Delete</button>
              </div>
              <select aria-label="Add to case or blockfile" value="" onChange={e => { const id = e.target.value; task.run(async () => { await insert(cur, id); return 'Added.' }) }}>
                <option value="">Add to case or blockfile…</option>{docs.filter(d => d.kind !== 'speech').map(d => <option key={d.id} value={d.id}>{d.kind}: {d.title}</option>)}
              </select>
              <p className="muted small">To put it on a flow, open the flow and press <kbd>Ctrl</kbd>+<kbd>E</kbd> in a cell.</p>
            </div> : <div className="panel"><Empty>Select a card to preview it.</Empty></div>}
          </div>
        </div>
      </div>
      {edit && <Modal title="Edit card" onClose={() => setEdit(null)}>
        <form className="col" onSubmit={async e => { e.preventDefault(); await saveVersion(edit.id, cur?.tag ?? '', cardHtml(cur!)); await update(edit.id, { ...edit, fp: fingerprint(edit.body, edit.tag) }); setEdit(null) }}>
          {FIELDS.map(k => <label className="col small" key={k}>{k === 'quals' ? 'author qualifications' : k}<input value={edit[k]} onChange={e => setEdit({ ...edit, [k]: e.target.value })} /></label>)}
          <label className="col small">side<select value={edit.side} onChange={e => setEdit({ ...edit, side: e.target.value as Card['side'] })}><option value="">none</option><option value="pro">pro</option><option value="con">con</option></select></label>
          <p className="muted small">Evidence text is kept as imported. Previous citation versions are saved in history.</p>
          <button className="primary">Save</button>
        </form>
      </Modal>}
    </Page>
  )
}
