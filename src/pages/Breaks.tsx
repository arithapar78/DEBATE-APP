import { useState } from 'react'
import { Page } from '../components/ui'
import { breakTable, needed } from '../lib/breaks'

export default function Breaks() {
  const [f, setF] = useState({ entries: 64, rounds: 6, slots: 16, wins: 0, losses: 0 })
  const num = (k: keyof typeof f, label: string, max = 1000) => <label className="col small">{label}<input type="number" min={0} max={max} style={{ width: 130 }} value={f[k]} onChange={e => setF({ ...f, [k]: Math.min(max, Math.max(0, Math.floor(+e.target.value))) })} /></label>
  const valid = f.entries >= 2 && f.rounds >= 1 && f.slots >= 1 && f.slots <= f.entries && f.wins + f.losses <= f.rounds
  const rows = valid ? breakTable(f.entries, f.rounds, f.slots) : []
  const n = valid ? needed(rows, f.wins, f.losses, f.rounds) : null
  const say = (v: number | null) => (v === null ? 'no longer possible' : v === 0 ? 'already there' : `win ${v} of the last ${n!.left}`)
  return <Page title="Break Calculator">
    <div className="col">
      <div className="panel row">{num('entries', 'Entries')}{num('rounds', 'Prelim rounds', 12)}{num('slots', 'Teams that break')}{num('wins', 'Your wins', 12)}{num('losses', 'Your losses', 12)}</div>
      {!valid && <div className="error">Check the numbers: break size can&apos;t exceed entries, and wins plus losses can&apos;t exceed rounds.</div>}
      {n && <div className="panel"><h2>What you need</h2><p><strong>Mathematical guarantee:</strong> {say(n.guaranteed)}</p><p><strong>Estimate, likely to clear:</strong> {say(n.likely)}</p><p><strong>Estimate, at least on the bubble:</strong> {say(n.bubble)}</p></div>}
      {valid && <div className="panel scrollx"><table><thead><tr><th>Record</th><th>Teams expected</th><th>Cumulative</th><th>Most possible at this or better</th><th>Outlook</th></tr></thead><tbody>{rows.map(r => <tr key={r.wins}><td>{r.wins}-{r.losses}</td><td>{r.expected.toFixed(1)}</td><td>{r.cumulative.toFixed(1)}</td><td>{r.maxPossible}</td><td className={r.status === 'guaranteed' || r.status === 'likely' ? 'good' : r.status === 'bubble' ? 'warn' : 'muted'}>{r.status === 'bubble' ? `bubble: about ${Math.max(0, Math.round(f.slots - (r.cumulative - r.expected)))} of ${Math.round(r.expected)} break on speaker points` : r.status}</td></tr>)}</tbody></table></div>}
      <div className="note">Expected = entries × C(rounds, wins) ÷ 2^rounds, which assumes power-matched even splits. The guarantee uses a hard ceiling: total wins in the tournament ÷ your wins. Byes, pull-ups, forfeits and tiebreakers move real cutoffs, and the tournament invitation decides.</div>
    </div>
  </Page>
}
