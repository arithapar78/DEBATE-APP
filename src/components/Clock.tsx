import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { newClock, pause, remaining, reset, start, type Clock as C } from '../lib/timer'
import { fmtTime } from '../lib/util'

export function beep(times = 1) {
  try {
    const ctx = new AudioContext()
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator(); const g = ctx.createGain(); o.connect(g); g.connect(ctx.destination)
      o.frequency.value = 880; g.gain.value = 0.15; o.start(ctx.currentTime + i * 0.3); o.stop(ctx.currentTime + i * 0.3 + 0.18)
    }
    setTimeout(() => ctx.close(), times * 300 + 300)
  } catch { /* audio unavailable */ }
}
/** Countdown driven by timestamps; the interval only repaints. */
export function useClock(ms: number, sound = true) {
  const [c, setC] = useState<C>(() => newClock(ms)); const [, tick] = useState(0); const last = useRef(ms)
  useEffect(() => { setC(newClock(ms)); last.current = ms }, [ms])
  useEffect(() => {
    if (c.endsAt === null) return
    const id = setInterval(() => {
      const r = remaining(c)
      if (sound && last.current > 30000 && r <= 30000 && c.total > 30000) beep(1)
      if (sound && last.current > 0 && r <= 0) beep(3)
      last.current = r; tick(x => x + 1)
    }, 200)
    return () => clearInterval(id)
  }, [c, sound])
  const left = remaining(c)
  return {
    left, running: c.endsAt !== null, elapsed: c.total - left,
    start: () => setC(x => start(x)), pause: () => setC(x => pause(x)),
    reset: () => { setC(x => reset(x)); last.current = ms },
    toggle: () => setC(x => (x.endsAt === null ? start(x) : pause(x))),
  }
}
export function ClockFace({ t }: { t: { left: number } }) {
  return <div className={`clock${t.left <= 0 ? ' over' : t.left <= 30000 ? ' low' : ''}`} role="timer">{fmtTime(t.left)}</div>
}
export function MiniClock({ label, minutes }: { label: string; minutes: number }) {
  const t = useClock(minutes * 60000)
  return <div className="row"><span className="muted small">{label}</span><strong className={t.left <= 0 ? 'bad' : ''} style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtTime(t.left)}</strong>
    <button className="ghost" aria-label={`${t.running ? 'Pause' : 'Start'} ${label}`} onClick={t.toggle}>{t.running ? <Pause size={13} /> : <Play size={13} />}</button>
    <button className="ghost" aria-label={`Reset ${label}`} onClick={t.reset}><RotateCcw size={13} /></button></div>
}
