import { db, TABLES } from '../db'
import { FileButton, Page, useTask } from '../components/ui'
import { MODELS } from '../config'
import { ask, usage } from '../lib/ai'
import { setSettings, useSettings, type Settings } from '../lib/settings'
import { day, download } from '../lib/util'

export async function exportAll() {
  const data: Record<string, unknown> = { app: 'outweigh', version: 1 }
  // audio recordings are left out to keep backups small
  for (const t of TABLES) data[t] = (await db.table(t).toArray()).map(r => ({ ...r, audio: undefined }))
  return JSON.stringify(data)
}
export async function importAll(json: string) {
  const data = JSON.parse(json) as Record<string, unknown>
  if (data.app !== 'outweigh') throw new Error('That file is not an Outweigh backup.')
  let n = 0
  for (const t of TABLES) {
    const rows = data[t]
    if (!Array.isArray(rows)) continue
    const good = rows.filter(r => r && typeof r.id === 'string'); await db.table(t).bulkPut(good); n += good.length
  }
  return n
}
export default function SettingsPage() {
  const s = useSettings(); const task = useTask(); const u = usage()
  const field = (k: keyof Settings, label: string, type = 'text') => <label className="col small">{label}<input type={type} value={s[k] as string | number} onChange={e => setSettings({ [k]: type === 'number' ? +e.target.value : e.target.value })} /></label>
  return <Page title="Settings">
    <div className="grid">
      <div className="panel col"><h2>AI</h2>
        <label className="col small">Anthropic API key<input type="password" autoComplete="off" placeholder="sk-ant-…" value={s.apiKey} onChange={e => setSettings({ apiKey: e.target.value.trim() })} /></label>
        <p className="muted small">Stored only in this browser and sent only to api.anthropic.com. It is never part of the website or your backups. Anyone using this browser profile can read it.</p>
        <label className="col small">Model<select value={s.model} onChange={e => setSettings({ model: e.target.value })}>{MODELS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
        {field('dailyCapUsd', 'Daily spend cap in USD (0 = none)', 'number')}
        <p className="muted small">Estimated today: ${u.usd.toFixed(3)} over {u.calls} calls · all time ${u.totalUsd.toFixed(2)}</p>
        <div className="row"><button disabled={!s.apiKey || task.busy} onClick={() => task.run(async () => { await ask({ system: 'Reply with OK.', prompt: 'ping', effort: 'low', maxTokens: 2000 }); return 'Key works.' })}>Test key</button><button disabled={!s.apiKey} onClick={() => setSettings({ apiKey: '' })}>Remove key</button></div>
      </div>
      <div className="panel col"><h2>Profile</h2>
        {field('name', 'Display name')}{field('school', 'School or team')}
        <label className="col small">Current resolution<textarea rows={3} value={s.resolution} onChange={e => setSettings({ resolution: e.target.value })} /></label>
        <label className="col small">Experience<select value={s.level} onChange={e => setSettings({ level: e.target.value })}><option value="novice">Novice</option><option value="varsity">Varsity</option><option value="toc">National circuit</option></select></label>
        <label className="col small">Appearance<select value={s.theme} onChange={e => setSettings({ theme: e.target.value as 'dark' | 'light' })}><option value="dark">Dark</option><option value="light">Light</option></select></label>
      </div>
      <div className="panel col"><h2>Speaking and flow</h2>
        {field('wpm', 'Your speaking speed (words per minute)', 'number')}{field('prepMin', 'Prep minutes', 'number')}
        <label className="col small">Shorthand (short=long, one per line; expands on space)<textarea rows={8} value={s.shorthand} onChange={e => setSettings({ shorthand: e.target.value })} /></label>
      </div>
      <div className="panel col"><h2>Browser extension</h2>
        <p className="muted small">Cuts cards on article pages and lets this site read openCaselist with your normal wiki sign-in.</p>
        <a className="btn" href="./outweigh-extension.zip" download>Download extension</a>
        <ol className="small" style={{ paddingLeft: 18 }}><li>Unzip it somewhere permanent.</li><li>Open chrome://extensions.</li><li>Turn on Developer mode.</li><li>Load unpacked, choose the folder.</li><li>Reload this page.</li></ol>
      </div>
      <div className="panel col"><h2>Your data</h2>
        <p className="muted small">Everything lives in this browser. Back it up: clearing site data erases it.</p>
        <button onClick={() => task.run(async () => download(`outweigh-backup-${day()}.json`, await exportAll(), 'application/json'))}>Download backup</button>
        <FileButton accept=".json" onFiles={f => task.run(async () => `Restored ${await importAll(await f[0].text())} records.`)}>Restore backup</FileButton>
        <button className="danger" onClick={async () => { if (!confirm('Delete every card, case, flow, recording and setting in this browser?')) return; await db.delete(); Object.keys(localStorage).filter(k => k.startsWith('outweigh')).forEach(k => localStorage.removeItem(k)); location.reload() }}>Delete all data</button>
        {task.status}
      </div>
    </div>
  </Page>
}
