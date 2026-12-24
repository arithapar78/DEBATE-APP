import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { addCards, db, fromParsed } from '../db'
import { DOC_TYPES, Empty, FileButton, Page, useTask } from '../components/ui'
import { clean, parseCards } from '../lib/cards'
import { fileToHtml } from '../lib/files'
import { hasBridge, oc, OCError, type Caselist, type Cite, type Hit, type Round, type School, type Team } from '../lib/opencaselist'
import { uid } from '../lib/util'
import { setSettings, useSettings } from '../lib/settings'

export default function Wiki({ lookup }: { lookup?: boolean }) {
  const s = useSettings(); const nav = useNavigate(); const task = useTask()
  const [connected, setConnected] = useState(false); const [bridge, setBridge] = useState(hasBridge())
  const [login, setLogin] = useState({ u: '', p: '' })
  const [lists, setLists] = useState<Caselist[]>([]); const [schools, setSchools] = useState<School[]>([]); const [teams, setTeams] = useState<Team[]>([])
  const [school, setSchool] = useState(''); const [team, setTeam] = useState(''); const [filter, setFilter] = useState('')
  const [rounds, setRounds] = useState<Round[] | null>(null); const [cites, setCites] = useState<Cite[]>([])
  const [q, setQ] = useState(''); const [hits, setHits] = useState<Hit[] | null>(null)
  const [file, setFile] = useState<{ name: string; html: string; side: 'pro' | 'con' } | null>(null)
  const connect = () => task.run(async () => {
    const c = await oc.caselists(); const pf = c.filter(x => x.slug.startsWith('hspf')); setLists(pf.length ? pf : c); setConnected(true)
    const slug = pf.some(x => x.slug === s.caselist) || !pf.length ? s.caselist : pf[0].slug
    setSettings({ caselist: slug }); setSchools(await oc.schools(slug))
  })
  useEffect(() => {
    const f = () => setBridge(hasBridge()); window.addEventListener('outweigh-bridge', f)
    f() // the extension may have answered between first render and this subscription
    return () => window.removeEventListener('outweigh-bridge', f)
  }, [])
  useEffect(() => { oc.caselists().then(() => connect()).catch(e => { if (!(e instanceof OCError)) throw e }) }, [bridge])
  const pickSchool = (name: string) => task.run(async () => { setSchool(name); setTeam(''); setRounds(null); setTeams(await oc.teams(s.caselist, name)) })
  const pickTeam = (name: string) => task.run(async () => { setTeam(name); const [r, c] = await Promise.all([oc.rounds(s.caselist, school, name), oc.cites(s.caselist, school, name)]); setRounds(r); setCites(c) })
  const openPath = (path: string, side?: string) => task.run(async () => {
    const f = await oc.file(path); setFile({ name: f.name.replace(/\.\w+$/, ''), html: await fileToHtml(f), side: /^(n|con|neg)/i.test(side ?? '') || /-(neg|con)-/i.test(path) ? 'con' : 'pro' })
  })
  const save = async (kind: 'case' | 'block') => {
    const id = uid()
    await db.docs.add({ id, kind, title: file!.name, side: file!.side, html: file!.html, category: 'openCaselist', against: '', updated: Date.now() })
    return id
  }
  const parsed = file ? fromParsed(parseCards(file.html), { origin: `openCaselist: ${file.name}`, folder: file.name, side: file.side, resolution: s.resolution }) : []
  return (
    <Page title={lookup ? 'Debater Lookup' : 'openCaselist'} actions={<>
      <a className="btn" href={`https://opencaselist.com/${s.caselist}`} target="_blank" rel="noreferrer">Open the wiki</a>
      <FileButton accept={DOC_TYPES} onFiles={f => task.run(async () => { setFile({ name: f[0].name.replace(/\.\w+$/, ''), html: await fileToHtml(f[0]), side: /-(neg|con)-/i.test(f[0].name) ? 'con' : 'pro' }) })}>Open downloaded file</FileButton></>}>
      <div className="col">
        {lookup && <div className="note">Shows only what teams chose to disclose publicly on the wiki. For records and pairings, use <a href="https://www.tabroom.com/index/results/ranked_list.mhtml" target="_blank" rel="noreferrer">Tabroom results</a> (needs your Tabroom login). Don&apos;t collect personal details about other students.</div>}
        {!connected && <div className="panel col">
          <h2>Connect openCaselist</h2>
          <p className="muted small">openCaselist signs you in with your Tabroom account. The password goes only to api.opencaselist.com and is never stored. {bridge ? 'Extension detected: just sign in on opencaselist.com, then press Retry.' : 'If your browser blocks the cross-site cookie, use the extension (Settings) or download files and open them here.'}</p>
          {!bridge && <form className="row" onSubmit={e => { e.preventDefault(); task.run(async () => { await oc.login(login.u, login.p); setLogin({ u: '', p: '' }); await connect() }) }}>
            <input type="email" autoComplete="username" aria-label="Tabroom email" placeholder="Tabroom email" value={login.u} onChange={e => setLogin({ ...login, u: e.target.value })} required />
            <input type="password" autoComplete="current-password" aria-label="Tabroom password" placeholder="Password" value={login.p} onChange={e => setLogin({ ...login, p: e.target.value })} required />
            <button className="primary" disabled={task.busy}>Connect</button></form>}
          {bridge && <button onClick={connect}>Retry</button>}
        </div>}
        {task.status}
        {file && <div className="panel col">
          <div className="row"><h2 className="grow">{file.name}</h2><select aria-label="Side" value={file.side} onChange={e => setFile({ ...file, side: e.target.value as 'pro' | 'con' })}><option value="pro">Pro</option><option value="con">Con</option></select></div>
          <div className="row">
            <button className="primary" onClick={async () => nav(`/drills?case=${await save('case')}`)}>Drill with this</button>
            <button onClick={async () => nav(`/cases/${await save('case')}`)}>Save as case</button>
            <button onClick={async () => nav(`/blocks/${await save('block')}`)}>Save as blockfile</button>
            <button disabled={!parsed.length} onClick={() => task.run(async () => { const r = await addCards(parsed); return `Added ${r.added} cards, skipped ${r.dupes} duplicates.` })}>Add {parsed.length} cards to library</button>
            <button onClick={() => setFile(null)}>Close</button>
          </div>
          <div className="cardbody prose" dangerouslySetInnerHTML={{ __html: clean(file.html) }} />
        </div>}
        {connected && <>
          <div className="row">
            <select aria-label="Caselist" value={s.caselist} onChange={e => { setSettings({ caselist: e.target.value }); setTeams([]); setRounds(null); task.run(async () => { setSchools(await oc.schools(e.target.value)) }) }}>{lists.map(l => <option key={l.slug} value={l.slug}>{l.name}</option>)}</select>
            <form className="row grow" onSubmit={e => { e.preventDefault(); if (q.trim()) task.run(async () => { setHits(await oc.search(q, s.caselist)) }) }}><input className="grow" aria-label="Search the wiki" placeholder="Search disclosed cases and blocks on this wiki…" value={q} onChange={e => setQ(e.target.value)} /><button>Search wiki</button></form>
          </div>
          {hits && <div className="panel list"><h2>Search results</h2>{!hits.length && <Empty>No results.</Empty>}{hits.slice(0, 40).map((h, i) => <div className="item" key={i}><span className="title" title={h.content?.slice(0, 500)}>{h.path}</span>{/\.(docx|pdf)$/i.test(h.path) && <button onClick={() => openPath(h.path)}>Open</button>}</div>)}</div>}
          <div className="grid">
            <div className="panel col"><h2>Schools</h2><input aria-label="Filter schools" placeholder="Filter…" value={filter} onChange={e => setFilter(e.target.value)} />
              <div style={{ maxHeight: 320, overflow: 'auto' }}>{schools.filter(x => (x.displayName ?? x.name).toLowerCase().includes(filter.toLowerCase())).map(x => <div className="item" key={x.name}><button className={`link title${school === x.name ? ' on' : ''}`} onClick={() => pickSchool(x.name)}>{x.displayName ?? x.name}</button><span className="muted small">{x.state}</span></div>)}</div></div>
            <div className="panel col"><h2>Teams</h2>{!teams.length && <Empty>Pick a school.</Empty>}{teams.map(t => <div className="item" key={t.name}><button className={`link title${team === t.name ? ' on' : ''}`} onClick={() => pickTeam(t.name)}>{t.display_name ?? t.name}</button></div>)}</div>
          </div>
          {rounds && <div className="panel scrollx"><h2>Disclosed rounds</h2>{!rounds.length ? <Empty>This team has not disclosed any rounds.</Empty> :
            <table><thead><tr><th>Tournament</th><th>Round</th><th>Side</th><th>Opponent</th><th>Report</th><th>File</th></tr></thead><tbody>{rounds.map(r => <tr key={r.round_id}><td>{r.tournament}</td><td>{r.round}</td><td>{r.side === 'A' ? 'Pro' : r.side === 'N' ? 'Con' : r.side}</td><td>{r.opponent}</td><td className="small muted">{r.report?.slice(0, 200)}{cites.filter(c => c.round_id === r.round_id).map(c => <details key={c.cite_id}><summary>{c.title ?? 'Cites'}</summary><div style={{ whiteSpace: 'pre-wrap' }}>{c.cites}</div></details>)}</td><td>{r.opensource ? <button onClick={() => openPath(r.opensource!, r.side)}>Open</button> : <span className="muted small">none</span>}</td></tr>)}</tbody></table>}</div>}
        </>}
      </div>
    </Page>
  )
}
