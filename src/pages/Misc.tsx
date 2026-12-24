import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { Empty, Page } from '../components/ui'
import { BRAND } from '../config'
import { uid } from '../lib/util'

const HELP: [string, string][] = [
  ['First steps', 'Set your resolution and API key in Settings. Import a .docx blockfile into the Evidence Library. Then run a drill.'],
  ['Running a drill', 'Pick a case (from the wiki, a file, or one you wrote), side, speech and judge. You get the round so far, prep time, then speak on the clock. Fix the transcript and ask for the decision.'],
  ['openCaselist', 'Connect with your Tabroom login. If the browser blocks it, set up the relay in Settings. You can also download a .docx from the wiki and press “Open downloaded file”.'],
  ['Transcription', 'Uses the browser’s speech recognition (Chrome and Edge). Chrome processes that audio on Google servers. Elsewhere, type your speech.'],
  ['Offline', 'Once the page has loaded, flowing, timing, editing and search keep working without a connection. AI features and the wiki need the internet. Do not reload while offline.'],
  ['Partner work', 'This version is single-user. Share by exporting a flow (JSON), case (DOCX) or a full backup.'],
  ['Shortcuts', '⌘/Ctrl+K command palette. Timer: Space, R, arrows, A, N, F. Flow: Enter, Tab, Alt+arrows, Ctrl+] / D / E / Z.'],
]
export default function Misc({ page }: { page: 'help' | 'ideas' }) {
  const [text, setText] = useState('')
  const ideas = useLiveQuery(() => db.tasks.where('kind').equals('idea').toArray()) ?? []
  if (page === 'help') return <Page title="Help Center"><div className="col">{HELP.map(([h, b]) => <div className="panel" key={h}><h2>{h}</h2><p>{b}</p></div>)}</div></Page>
  return <Page title="Ideas & Bugs" actions={<a className="btn" href={`${BRAND.repo}/issues/new`} target="_blank" rel="noreferrer">Open a GitHub issue</a>}>
    <div className="col">
      <form className="row" onSubmit={e => { e.preventDefault(); if (text.trim()) db.tasks.add({ id: uid(), kind: 'idea', text: text.trim(), done: 0, updated: Date.now() }); setText('') }}><input className="grow" aria-label="New idea or bug" placeholder="Note an idea or bug" value={text} onChange={e => setText(e.target.value)} /><button className="primary">Add</button></form>
      <div className="panel list">{!ideas.length && <Empty>Nothing logged.</Empty>}{ideas.map(t => <div className="item" key={t.id}><span className="title">{t.text}</span>
        <select aria-label="Status" value={t.done} onChange={e => db.tasks.update(t.id, { done: +e.target.value })}><option value={0}>Planned</option><option value={2}>In development</option><option value={1}>Completed</option><option value={3}>Declined</option></select>
        <button className="ghost" onClick={() => db.tasks.delete(t.id)}>Delete</button></div>)}</div>
    </div>
  </Page>
}
