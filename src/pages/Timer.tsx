import { useEffect, useRef, useState } from 'react'
import { Page } from '../components/ui'
import { beep, ClockFace, useClock } from '../components/Clock'
import { ROUND } from '../lib/pf'
import { useSettings, setSettings } from '../lib/settings'

const KEY = 'outweigh.times'
const load = (): number[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '') as number[]; if (v.length === ROUND.length) return v } catch { /* default */ } return ROUND.map(r => r.min) }
export default function TimerPage() {
  const s = useSettings()
  const [mins, setMins] = useState(load); const [i, setI] = useState(0); const [full, setFull] = useState(false); const [sound, setSound] = useState(true); const [edit, setEdit] = useState(false)
  const main = useClock(mins[i] * 60000, sound); const pro = useClock(s.prepMin * 60000, sound); const con = useClock(s.prepMin * 60000, sound)
  const ref = useRef<HTMLDivElement>(null)
  const jump = (n: number) => { main.reset(); setI(Math.max(0, Math.min(ROUND.length - 1, n))) }
  const prep = (p: typeof pro) => { main.pause(); (p === pro ? con : pro).pause(); p.toggle() }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea') || e.metaKey || e.ctrlKey) return
      if (e.code === 'Space') { e.preventDefault(); pro.pause(); con.pause(); main.toggle() }
      else if (e.key === 'r') main.reset()
      else if (e.key === 'ArrowRight') jump(i + 1)
      else if (e.key === 'ArrowLeft') jump(i - 1)
      else if (e.key === 'a') prep(pro)
      else if (e.key === 'n') prep(con)
      else if (e.key === 'f') setFull(x => !x)
      else if (e.key === 'Escape') setFull(false)
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (full) ref.current?.requestFullscreen?.().catch(() => {})
    else if (document.fullscreenElement) document.exitFullscreen()
  }, [full])
  const controls = <div className="row" style={{ justifyContent: 'center' }}>
    <button onClick={() => jump(i - 1)} disabled={i === 0}>Previous</button>
    <button className="primary" onClick={() => { if (sound && !main.running) beep(1); pro.pause(); con.pause(); main.toggle() }}>{main.running ? 'Pause' : 'Start'}</button>
    <button onClick={main.reset}>Reset</button>
    <button onClick={() => jump(i + 1)} disabled={i === ROUND.length - 1}>Skip</button>
    <button onClick={() => setFull(x => !x)}>{full ? 'Exit full screen' : 'Full screen'}</button>
  </div>
  return <Page title="Debate Timer" actions={<><button onClick={() => setSound(x => !x)} aria-pressed={sound}>Sound {sound ? 'on' : 'off'}</button><button onClick={() => setEdit(x => !x)}>Tournament rules</button></>}>
    <div className="col">
      <div ref={ref} className={full ? 'timerfull' : 'panel col'} style={{ alignItems: 'center' }}>
        <h2>{ROUND[i].name}</h2><ClockFace t={main} />{controls}
        <p className="muted small"><kbd>Space</kbd> start/pause · <kbd>R</kbd> reset · <kbd>←</kbd><kbd>→</kbd> speech · <kbd>A</kbd>/<kbd>N</kbd> Pro/Con prep · <kbd>F</kbd> full screen</p>
      </div>
      <div className="grid">{([['Pro prep', pro], ['Con prep', con]] as const).map(([label, p]) => <div className="panel col" key={label} style={{ alignItems: 'center' }}><h2>{label}</h2><ClockFace t={p} /><div className="row"><button onClick={() => prep(p)}>{p.running ? 'Pause' : 'Start'}</button><button onClick={p.reset}>Reset</button></div></div>)}</div>
      {edit && <div className="panel col"><h2>Times (minutes)</h2>
        <label className="row">Prep per team<input type="number" min={0} step={0.5} style={{ width: 80 }} value={s.prepMin} onChange={e => setSettings({ prepMin: +e.target.value })} /></label>
        {ROUND.map((r, k) => <label className="row" key={r.name}><span style={{ width: 170 }}>{r.name}</span><input type="number" min={0} step={0.5} style={{ width: 80 }} value={mins[k]} onChange={e => { const n = [...mins]; n[k] = +e.target.value; setMins(n); localStorage.setItem(KEY, JSON.stringify(n)) }} /></label>)}
        <button onClick={() => { localStorage.removeItem(KEY); setMins(load()); setSettings({ prepMin: 3 }) }}>Restore NSDA defaults</button></div>}
      <div className="panel"><h2>Round order</h2>{ROUND.map((r, k) => <div className="item" key={r.name}><button className={`link title${k === i ? ' on' : ''}`} onClick={() => jump(k)}>{r.name}</button><span className="muted">{mins[k]}:00</span></div>)}</div>
    </div>
  </Page>
}
