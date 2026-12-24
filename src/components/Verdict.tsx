import { useMemo, useEffect } from 'react'
import type { Judged } from '../db'
import { fmtTime } from '../lib/util'
import type { Seg } from './recorder'

export function AudioPlayer({ blob }: { blob: Blob }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return <audio controls src={url} aria-label="Your recording" />
}
const at = (quote: string, segs: Seg[]) => {
  const key = quote.toLowerCase().slice(0, 25)
  const s = segs.find(x => key && x.text.toLowerCase().includes(key))
  return s ? `[${fmtTime(s.at * 1000)}] ` : ''
}
export default function Verdict({ r, segments = [] }: { r: Judged; segments?: Seg[] }) {
  return <div className="col">
    <div className="panel col">
      <div className="row"><span className={`score ${r.ballot === 'you' ? 'good' : 'bad'}`}>{r.ballot === 'you' ? 'W' : 'L'}</span><span className="score">{r.score}<span className="muted small">/100</span></span><span className="muted">{r.speaks.toFixed(1)} speaks · AI practice feedback, not an official result</span></div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{r.rfd}</p>
    </div>
    <div className="panel scrollx"><h2>Rubric</h2><table><tbody>{r.rubric.map(x => <tr key={x.name}><td style={{ width: 130 }}>{x.name}</td><td style={{ width: 120 }}><div className="bar"><i style={{ width: `${x.score * 10}%` }} /></div>{x.score}/10</td><td className="muted">{x.note}</td></tr>)}</tbody></table></div>
    <div className="grid">
      <div className="panel col"><h2 className="good">Strengths</h2>{r.strengths.map((s, i) => <div key={i}>{s.point}{s.quote && <p className="muted small">{at(s.quote, segments)}“{s.quote}”</p>}</div>)}</div>
      <div className="panel col"><h2 className="warn">Fix next</h2>{r.fixes.map((s, i) => <div key={i}>{s.point}{s.quote && <p className="muted small">{at(s.quote, segments)}“{s.quote}”</p>}{s.rewrite && <p className="small">Try: {s.rewrite}</p>}</div>)}</div>
      {r.dropped.length > 0 && <div className="panel col"><h2 className="bad">Dropped</h2>{r.dropped.map((d, i) => <div key={i}>{d}</div>)}</div>}
    </div>
    <div className="note">Next drill: {r.nextDrill}</div>
  </div>
}
