import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { Page, useTask } from '../components/ui'
import { ask, doc } from '../lib/ai'
import { copyRich } from '../lib/files'
import { esc, fmtTime, speakSeconds, stripTags, words } from '../lib/util'
import { useSettings } from '../lib/settings'

const KINDS = ['Constructive', 'Rebuttal', 'Summary', 'Final Focus', 'Crossfire preparation', 'Overview', 'Weighing']
export default function Rhetoric() {
  const s = useSettings(); const task = useTask()
  const cards = useLiveQuery(() => db.cards.orderBy('updated').reverse().filter(c => !c.archived).toArray()) ?? []
  const [source, setSource] = useState(''); const [out, setOut] = useState('')
  const [o, setO] = useState({ kind: 'Rebuttal', seconds: 30, formality: 3, persuasion: 3, complexity: 3, wpm: s.wpm, judge: 'flay' })
  const slider = (k: 'formality' | 'persuasion' | 'complexity', label: string) => <label className="row small"><span style={{ width: 130 }}>{label}</span><input type="range" min={1} max={5} value={o[k]} onChange={e => setO({ ...o, [k]: +e.target.value })} />{o[k]}</label>
  const go = () => task.run(async () => {
    setOut('')
    await ask({ system: 'You turn debate evidence into spoken Public Forum rhetoric. Preserve the meaning and strength of the original: never add claims, numbers or certainty it does not support. Output only the words to be said.', prompt: `Speech type: ${o.kind}\nLength: about ${Math.round((o.seconds * o.wpm) / 60)} words (${o.seconds}s at ${o.wpm} wpm)\nFormality ${o.formality}/5, persuasiveness ${o.persuasion}/5, technical complexity ${o.complexity}/5\nJudge: ${o.judge}\n${doc('evidence', source)}`, onText: setOut, effort: 'low' })
  })
  return <Page title="Rhetoric Assistant">
    <div className="col">
      <div className="panel col">
        <div className="row">
          <select aria-label="Speech type" value={o.kind} onChange={e => setO({ ...o, kind: e.target.value })}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
          <select aria-label="Judge" value={o.judge} onChange={e => setO({ ...o, judge: e.target.value })}><option value="lay">Lay judge</option><option value="flay">Flay judge</option><option value="tech">Tech judge</option></select>
          <label className="row small">Seconds<input type="number" min={10} max={240} style={{ width: 70 }} value={o.seconds} onChange={e => setO({ ...o, seconds: +e.target.value })} /></label>
          <label className="row small">WPM<input type="number" min={100} max={350} style={{ width: 70 }} value={o.wpm} onChange={e => setO({ ...o, wpm: +e.target.value })} /></label>
        </div>
        {slider('formality', 'Formality')}{slider('persuasion', 'Persuasiveness')}{slider('complexity', 'Technical complexity')}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' }}>
        <div className="panel col"><h2>Original evidence</h2>
          <select aria-label="Load a card" value="" onChange={e => { const c = cards.find(x => x.id === e.target.value); if (c) setSource(`${c.tag}\n${c.cite}\n${stripTags(c.body)}`) }}><option value="">Load from library…</option>{cards.map(c => <option key={c.id} value={c.id}>{c.tag.slice(0, 90)}</option>)}</select>
          <textarea rows={14} aria-label="Original evidence" placeholder="Paste evidence or a dense argument" value={source} onChange={e => setSource(e.target.value)} />
          <button className="primary" disabled={!source.trim() || task.busy} onClick={go}>Write rhetoric</button>{task.status}
        </div>
        <div className="panel col"><h2>Generated rhetoric <span className="tag">AI writing, not evidence</span></h2>
          <textarea rows={17} aria-label="Generated rhetoric" value={out} onChange={e => setOut(e.target.value)} />
          <div className="row"><span className="muted small grow">{words(out)} words · {fmtTime(speakSeconds(words(out), o.wpm) * 1000)}</span><button disabled={!out} onClick={() => task.run(async () => { await copyRich(`<p>${esc(out).replace(/\n/g, '<br>')}</p>`, out); return 'Copied.' })}>Copy</button></div>
        </div>
      </div>
    </div>
  </Page>
}
