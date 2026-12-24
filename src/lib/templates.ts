const contention = (n: number) => `<h2>Contention ${n}: </h2><h3>Uniqueness</h3><p></p><h3>Link</h3><p></p><h3>Internal link</h3><p></p><h3>Impact</h3><p></p>`
const block = ['No link', 'No internal link', 'Link turn', 'Impact turn', 'Non-unique', 'Impact defense', 'Alternative causality', 'Empirical defense']
export const TEMPLATES = [
  { kind: 'case', name: 'Two contentions', html: `<h1>Case title</h1><p>We affirm/negate.</p><h2>Framework</h2><p></p><h2>Definitions</h2><p></p>${contention(1)}${contention(2)}<h2>Weighing</h2><p></p>` },
  { kind: 'case', name: 'One deep contention', html: `<h1>Case title</h1><h2>Framework</h2><p></p>${contention(1)}<h2>Weighing</h2><p></p>` },
  { kind: 'case', name: 'Blank', html: '' },
  { kind: 'block', name: 'Full response set', html: `<h1>A2: </h1><h2>Defense</h2>${block.filter(b => !/turn/.test(b)).map(b => `<h4>${b}: </h4><p></p>`).join('')}<h2>Offense</h2><h4>Link turn: </h4><p></p><h4>Impact turn: </h4><p></p><h2>Weighing</h2><h4>Magnitude: </h4><p></p><h4>Probability: </h4><p></p><h4>Timeframe: </h4><p></p><h4>Prerequisite: </h4><p></p>` },
  { kind: 'block', name: 'Frontline', html: '<h1>Frontline: </h1><h2>A2: </h2><h4>1. </h4><p></p><h4>2. </h4><p></p><h2>A2: </h2><h4>1. </h4><p></p>' },
  { kind: 'block', name: 'Blank', html: '' },
] as const
export const RESPONSE_TYPES = ['No link', 'Link turn', 'Impact turn', 'Non-unique', 'No internal link', 'Impact defense', 'Alternative causality', 'Empirical defense', 'Magnitude weighing', 'Probability weighing', 'Timeframe weighing', 'Prerequisite weighing']
