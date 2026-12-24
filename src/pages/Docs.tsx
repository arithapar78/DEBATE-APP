import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Doc } from '../db'
import { DOC_TYPES, Empty, FileButton, Page, useTask } from '../components/ui'
import { fileToHtml } from '../lib/files'
import { stripTags, uid } from '../lib/util'
import { TEMPLATES } from '../lib/templates'

export default function Docs({ kind }: { kind: 'case' | 'block' }) {
  const nav = useNavigate(); const task = useTask(); const [q, setQ] = useState(''); const [tpl, setTpl] = useState(0)
  const all = useLiveQuery(() => db.docs.orderBy('updated').reverse().filter(d => d.kind === kind).toArray(), [kind])
  const list = (all ?? []).filter(d => !q || `${d.title} ${d.against} ${d.category} ${stripTags(d.html)}`.toLowerCase().includes(q.toLowerCase()))
  const options = TEMPLATES.filter(t => t.kind === kind)
  const create = async (p: Partial<Doc>) => {
    const d: Doc = { id: uid(), kind, title: kind === 'case' ? 'New case' : 'New blockfile', side: 'pro', html: '', category: '', against: '', updated: Date.now(), ...p }
    await db.docs.add(d); nav(`/${kind}s/${d.id}`)
  }
  const title = kind === 'case' ? 'Cases' : 'Block Builder'
  return (
    <Page title={title} actions={<>
      <FileButton accept={DOC_TYPES} multiple onFiles={f => task.run(async () => { for (const file of f) await db.docs.add({ id: uid(), kind, title: file.name.replace(/\.\w+$/, ''), side: 'pro', html: await fileToHtml(file), category: '', against: '', updated: Date.now() }); return `Imported ${f.length} file(s).` })}>Import document</FileButton>
      <select aria-label="Template" value={tpl} onChange={e => setTpl(+e.target.value)}>{options.map((t, i) => <option key={t.name} value={i}>{t.name}</option>)}</select>
      <button className="primary" onClick={() => create({ html: options[tpl].html })}>New {kind === 'case' ? 'case' : 'blockfile'}</button></>}>
      <div className="col">
        <input aria-label={`Search ${title}`} placeholder={kind === 'case' ? 'Search cases…' : 'Search inside every blockfile…'} value={q} onChange={e => setQ(e.target.value)} />
        {task.status}
        <div className="panel list">
          {all && !list.length && <Empty>{all.length ? 'Nothing matches.' : `No ${kind === 'case' ? 'cases' : 'blocks'} yet. Start from a template or import a .docx.`}</Empty>}
          {list.map(d => <div className="item" key={d.id}>
            <span className={`tag ${d.side}`}>{d.side}</span>
            <Link className="title" to={`/${kind}s/${d.id}`}>{d.title}</Link>
            {d.against && <span className="muted small">A2: {d.against}</span>}
            <button className="ghost" onClick={() => create({ ...d, id: uid(), title: `${d.title} (copy)`, updated: Date.now() })}>Duplicate</button>
            <button className="ghost danger" onClick={() => confirm(`Delete “${d.title}”?`) && db.docs.delete(d.id)}>Delete</button>
          </div>)}
        </div>
      </div>
    </Page>
  )
}
