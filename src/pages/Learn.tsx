import { useState } from 'react'
import { Empty, Page } from '../components/ui'
import { GUIDES } from '../lib/content'

const KEY = 'outweigh.learn'
export default function Learn() {
  const [done, setDone] = useState<string[]>(() => JSON.parse(localStorage.getItem(KEY) ?? '[]'))
  const [id, setId] = useState(GUIDES[0].id); const [q, setQ] = useState(''); const [ans, setAns] = useState<Record<number, number>>({})
  const list = GUIDES.filter(g => `${g.title} ${g.body.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  const g = GUIDES.find(x => x.id === id)!
  const pick = (i: number, k: number) => {
    const n = { ...ans, [i]: k }; setAns(n)
    if (g.quiz.every((x, j) => n[j] === x.correct) && !done.includes(g.id)) { const d = [...done, g.id]; setDone(d); localStorage.setItem(KEY, JSON.stringify(d)) }
  }
  return <Page title="Learning Center" actions={<span className="tag">{done.length}/{GUIDES.length} completed</span>}>
    <div className="bar" style={{ marginBottom: 12 }}><i style={{ width: `${(done.length / GUIDES.length) * 100}%` }} /></div>
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <div className="panel col" style={{ width: 260 }}><input aria-label="Search guides" placeholder="Search guides…" value={q} onChange={e => setQ(e.target.value)} />
        {!list.length && <Empty>No guide matches.</Empty>}{list.map(x => <button key={x.id} className={`link${x.id === id ? ' on' : ''}`} onClick={() => { setId(x.id); setAns({}) }}>{done.includes(x.id) ? '✓ ' : ''}{x.title}</button>)}</div>
      <article className="panel prose grow" style={{ minWidth: 280 }}>
        <h2>{g.title}</h2>{g.body.map(p => <p key={p}>{p}</p>)}
        <h3>Check yourself</h3>
        {g.quiz.map((x, i) => <fieldset key={x.q} style={{ border: 0, margin: '8px 0' }}><legend>{x.q}</legend><div className="row">{x.a.map((a, k) => <button key={a} className={ans[i] === k ? 'on' : ''} onClick={() => pick(i, k)}>{a}</button>)}</div>{ans[i] !== undefined && <p className={ans[i] === x.correct ? 'good' : 'bad'}>{ans[i] === x.correct ? 'Correct.' : 'Not quite, try again.'}</p>}</fieldset>)}
      </article>
    </div>
  </Page>
}
