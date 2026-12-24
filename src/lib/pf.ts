export type Side = 'pro' | 'con'
export const SPEECHES = [
  { id: 'c', name: 'Constructive', min: 4 }, { id: 'r', name: 'Rebuttal', min: 4 },
  { id: 's', name: 'Summary', min: 3 }, { id: 'f', name: 'Final Focus', min: 2 },
] as const
export type SpeechId = (typeof SPEECHES)[number]['id']
export interface Segment { name: string; min: number; side?: 'first' | 'second'; kind: 'speech' | 'cx' }
export const ROUND: Segment[] = [
  { name: 'First Constructive', min: 4, side: 'first', kind: 'speech' }, { name: 'Second Constructive', min: 4, side: 'second', kind: 'speech' },
  { name: 'First Crossfire', min: 3, kind: 'cx' },
  { name: 'First Rebuttal', min: 4, side: 'first', kind: 'speech' }, { name: 'Second Rebuttal', min: 4, side: 'second', kind: 'speech' },
  { name: 'Second Crossfire', min: 3, kind: 'cx' },
  { name: 'First Summary', min: 3, side: 'first', kind: 'speech' }, { name: 'Second Summary', min: 3, side: 'second', kind: 'speech' },
  { name: 'Grand Crossfire', min: 3, kind: 'cx' },
  { name: 'First Final Focus', min: 2, side: 'first', kind: 'speech' }, { name: 'Second Final Focus', min: 2, side: 'second', kind: 'speech' },
]
export const other = (s: Side): Side => (s === 'pro' ? 'con' : 'pro')
/** Flow columns in speaking order for a given first speaker. */
export const columns = (first: Side) => ROUND.filter(s => s.kind === 'speech').map(s => {
  const side = s.side === 'first' ? first : other(first)
  return { name: s.name.replace(/^(First|Second) /, ''), label: `${side === 'pro' ? 'Pro' : 'Con'} ${s.name.replace(/^(First|Second) /, '')}`, side }
})
