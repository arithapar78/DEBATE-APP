# Roadmap

## Done
- [x] Foundation: design system, navigation, command palette, local database, dashboard, onboarding
- [x] Evidence: library, search, import/export, card cutter, extension, cases, blocks, rhetoric
- [x] Competition: flow, speech doc, timer, tournament/judge notes, lookup, breaks, bracket
- [x] Training: drills, crossfire, speech and case review, learning, games
- [x] openCaselist adapter (direct, extension, manual file)
- [x] Unit and browser tests; one live AI drill verified

## Needs a check with your accounts
- [ ] openCaselist with a real Tabroom account (bad-password path checked live; extension path tested with stand-in wiki data)
- [ ] Extension in your own Chrome (automated test covers it in Chromium)
- [ ] Real microphone transcription (automated tests use a fake mic with no speech)

## Later, if wanted
- [ ] Supabase sync, partner flowing
- [ ] Transcription of uploaded audio (needs a speech-to-text provider)
- [ ] Semantic embeddings for large libraries
- [ ] Accessibility audit with a screen reader

## Handoff
Run `npm ci && npm run lint && npm test && npm run build && npm run e2e`. Deployment is in README.
