import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { Page } from '../components/ui'
import { QUESTIONS, seeded, type Q } from '../lib/content'
import { day, uid } from '../lib/util'

const CATS = [...new Set(QUESTIONS.map(q => q.cat))]
export default function Games() {
  const [game, setGame] = useState<{ title: string; items: { q: Q; options: string[] }[]; players: string[] } | null>(null)
  const [i, setI] = useState(0); const [pick, setPick] = useState<string | null>(null); const [scores, setScores] = useState<number[]>([])
  const [names, setNames] = useState('')
  const history = useLiveQuery(() => db.practice.where('kind').equals('game').reverse().sortBy('updated')) ?? []
  const start = (title: string, qs: Q[], players = ['You']) => {
    setGame({ title, players, items: qs.map(q => ({ q, options: seeded(q.a, q.q + Date.now(), 3) })) }); setI(0); setPick(null); setScores(players.map(() => 0))
  }
  const answer = (o: string) => {
    if (pick || !game) return
    setPick(o)
    if (o === game.items[i].q.a[0]) setScores(s => s.map((v, k) => (k === i % game.players.length ? v + 1 : v)))
  }
  const next = async () => {
    if (!game) return
    if (i + 1 === game.items.length && game.players.length === 1) {
      const score = Math.round((scores[0] / game.items.length) * 100)
      await db.practice.add({ id: uid(), updated: Date.now(), kind: 'game', title: game.title, speech: '', side: 'pro', judge: 'flay', level: 'varsity', transcript: '', seconds: 0, score, xp: scores[0] * 5 })
    }
    setI(i + 1); setPick(null)
  }
  const daily = history.some(h => h.title === 'Daily challenge' && day(h.updated) === day())
  if (game) {
    const item = game.items[i]
    if (!item) return <Page title={game.title}><div className="panel col">{game.players.map((p, k) => <p key={p + k}>{p}: <strong>{scores[k]}</strong></p>)}<div><button className="primary" onClick={() => setGame(null)}>Back to games</button></div></div></Page>
    return <Page title={game.title} actions={<button onClick={() => setGame(null)}>Quit</button>}>
      <div className="panel col"><span className="muted small">{i + 1}/{game.items.length} · {item.q.cat}{game.players.length > 1 && ` · ${game.players[i % game.players.length]}'s turn`}</span><p>{item.q.q}</p>
        {item.options.map(o => <button key={o} style={{ justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'left', borderColor: pick && o === item.q.a[0] ? 'var(--good)' : pick === o ? 'var(--bad)' : undefined }} onClick={() => answer(o)}>{o}</button>)}
        {pick && <><p className={pick === item.q.a[0] ? 'good' : 'bad'}>{pick === item.q.a[0] ? 'Correct. ' : 'Missed. '}{item.q.why}</p><div><button className="primary" onClick={next}>Next</button></div></>}
      </div>
    </Page>
  }
  return <Page title="Debate Games">
    <div className="grid">
      <div className="panel col"><h2>Daily challenge</h2><p className="muted">Five questions, the same set all day.</p><button className="primary" disabled={daily} onClick={() => start('Daily challenge', seeded(QUESTIONS, day(), 5))}>{daily ? 'Done for today' : 'Play'}</button></div>
      {CATS.map(c => <div className="panel col" key={c}><h2>{c}</h2><button onClick={() => start(c, seeded(QUESTIONS.filter(q => q.cat === c), String(Date.now()), 5))}>Play</button></div>)}
      <div className="panel col"><h2>Pass-and-play</h2><p className="muted">2–4 players on one screen, taking turns.</p><input aria-label="Player names" placeholder="Names, comma separated" value={names} onChange={e => setNames(e.target.value)} />
        <button onClick={() => { const p = names.split(',').map(x => x.trim()).filter(Boolean).slice(0, 4); const players = p.length > 1 ? p : ['Player 1', 'Player 2']; start('Pass-and-play', seeded(QUESTIONS, String(Date.now()), players.length * 4), players) }}>Start</button></div>
    </div>
    <div className="panel" style={{ marginTop: 12 }}><h2>Your scores</h2>{!history.length && <p className="muted">No games yet.</p>}{history.slice(0, 10).map(h => <div className="item" key={h.id}><span className="title">{h.title}</span><span className="muted">{h.score}% · {day(h.updated)}</span></div>)}</div>
  </Page>
}
