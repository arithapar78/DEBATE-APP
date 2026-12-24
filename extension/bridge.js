// Runs only on the Outweigh site and delivers cards you saved with the cutter.
const post = data => window.postMessage({ source: 'outweigh-ext', ...data }, location.origin)
async function sendCards() {
  const { queue = [] } = await chrome.storage.local.get('queue')
  if (queue.length) post({ type: 'cards', cards: queue })
}
window.addEventListener('message', async e => {
  if (e.source !== window || e.origin !== location.origin || e.data?.source !== 'outweigh-app') return
  const m = e.data
  if (m.type === 'want-cards') sendCards()
  if (m.type === 'cards-saved') chrome.storage.local.set({ queue: [] })
})
chrome.storage.onChanged.addListener(c => { if (c.queue?.newValue?.length) sendCards() })
