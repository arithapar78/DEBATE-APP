import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { addCards, newCard } from '../db'
import { DOC_TYPES, FileButton, Page, useTask } from '../components/ui'
import { cardHtml, clean } from '../lib/cards'
import { copyRich, fileToHtml, htmlToDocx, printHtml } from '../lib/files'
import { download, esc, stripTags } from '../lib/util'

export default function Cutter() {
  const [m, setM] = useState({ tag: '', author: '', quals: '', date: '', title: '', source: '', url: '', side: '' as '' | 'pro' | 'con' })
  const [cite, setCite] = useState<string | null>(null)
  const [html, setHtml] = useState(''); const [original, setOriginal] = useState('')
  const box = useRef<HTMLDivElement>(null); const task = useTask()
  const year = /\d{4}/.exec(m.date)?.[0]
  const auto = [m.author && `${m.author.split(/\s+/).pop()}${year ? ' ' + year.slice(2) : ''}`, [m.author, m.quals, m.date, m.title && `“${m.title}”`, m.source, m.url].filter(Boolean).join(', ')].filter(Boolean).join(' [') + (m.author ? ']' : '')
  const citation = cite ?? auto
  const load = (h: string) => { setHtml(h); setOriginal(stripTags(h)); if (box.current) box.current.innerHTML = h }
  const wrap = (tag: 'u' | 'mark' | 'strong' | 'small' | 'clear') => {
    const sel = window.getSelection(); if (!sel || sel.isCollapsed || !box.current?.contains(sel.anchorNode) || !box.current.contains(sel.focusNode)) { task.setError('Select text inside the evidence box first.'); return }
    task.setError('')
    const r = sel.getRangeAt(0)
    // wrap each text node separately so formatting never breaks paragraph structure
    const walker = document.createTreeWalker(box.current, NodeFilter.SHOW_TEXT); const nodes: Text[] = []
    while (walker.nextNode()) if (r.intersectsNode(walker.currentNode)) nodes.push(walker.currentNode as Text)
    const parts = nodes.map(n => ({ n, from: n === r.startContainer ? r.startOffset : 0, to: n === r.endContainer ? r.endOffset : n.length }))
    for (const { n, from, to } of parts) {
      if (to <= from) continue
      const mid = from ? n.splitText(from) : n; if (to - from < mid.length) mid.splitText(to - from)
      if (tag === 'clear') { let p = mid.parentElement; while (p && p !== box.current && /^(U|MARK|STRONG|B)$/.test(p.tagName)) { const next: HTMLElement | null = p.parentElement; p.replaceWith(...p.childNodes); p = next } continue }
      const el = document.createElement(tag === 'small' ? 'span' : tag); mid.replaceWith(el); el.appendChild(mid)
    }
    sel.removeAllRanges(); setHtml(box.current.innerHTML)
  }
  const body = clean(html)
  const full = cardHtml({ tag: m.tag || 'Untitled', cite: citation, body })
  const changed = original && stripTags(body).replace(/\s+/g, '') !== original.replace(/\s+/g, '')
  const need = () => { if (!m.tag.trim() || !stripTags(body).trim()) throw new Error('Add a tag and some evidence text first.') }
  return (
    <Page title="Card Cutter" actions={<><Link className="btn" to="/settings">Get the browser extension</Link><FileButton accept={DOC_TYPES} onFiles={f => task.run(async () => { load(await fileToHtml(f[0])); return 'Loaded. Delete nothing you need: underline and highlight what you will read.' })}>Upload document</FileButton></>}>
      <div className="split">
        <div className="col">
          <input aria-label="Argument tag" placeholder="Argument tag: the claim this card proves" value={m.tag} onChange={e => setM({ ...m, tag: e.target.value })} />
          <div className="row">
            <button onClick={() => wrap('u')}><u>Underline</u></button><button onClick={() => wrap('mark')}><mark>Highlight</mark></button><button onClick={() => wrap('strong')}><strong>Bold</strong></button><button onClick={() => wrap('clear')}>Clear format</button>
          </div>
          <div ref={box} className="panel cardbody" style={{ minHeight: 280, maxHeight: '55vh' }} contentEditable suppressContentEditableWarning role="textbox" aria-label="Evidence text" aria-multiline="true"
            onInput={e => setHtml(e.currentTarget.innerHTML)}
            onPaste={e => { e.preventDefault(); const t = e.clipboardData.getData('text/plain'); load((box.current?.textContent?.trim() ? box.current.innerHTML : '') + t.split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')) }} />
          {changed && <p className="warn small">The evidence text now differs from what you pasted or uploaded. Never alter the author's words.</p>}
          <p className="muted small">Browsers block this site from fetching articles directly. Paste the text here, or use the extension to cut straight from the article. Paywalls are never bypassed.</p>
          {task.status}
        </div>
        <div className="panel col">
          <h2>Citation</h2>
          {(['author', 'quals', 'date', 'title', 'source', 'url'] as const).map(k => <input key={k} aria-label={k === 'quals' ? 'Qualifications' : k} placeholder={k === 'quals' ? 'Qualifications (only if stated)' : k[0].toUpperCase() + k.slice(1)} value={m[k]} onChange={e => setM({ ...m, [k]: e.target.value })} />)}
          <select aria-label="Side" value={m.side} onChange={e => setM({ ...m, side: e.target.value as typeof m.side })}><option value="">No side</option><option value="pro">Pro</option><option value="con">Con</option></select>
          <textarea rows={3} aria-label="Citation" value={citation} onChange={e => setCite(e.target.value)} />
          <button className="primary" onClick={() => task.run(async () => { need(); const r = await addCards([newCard({ tag: m.tag, cite: citation, author: m.author, quals: m.quals, date: m.date, source: m.source, url: m.url, side: m.side, body, origin: m.url || 'card cutter' })]); return r.added ? 'Saved to your library.' : 'That evidence is already in your library.' })}>Save card</button>
          <div className="row">
            <button onClick={() => task.run(async () => { need(); await copyRich(full, stripTags(full)); return 'Copied.' })}>Copy</button>
            <button onClick={() => task.run(async () => { need(); download(`${m.tag}.docx`, await htmlToDocx(m.tag, full)) })}>DOCX</button>
            <button onClick={() => task.run(async () => { need(); download(`${m.tag}.html`, full, 'text/html') })}>HTML</button>
            <button onClick={() => task.run(async () => { need(); printHtml(m.tag, full) })}>PDF</button>
          </div>
        </div>
      </div>
    </Page>
  )
}
