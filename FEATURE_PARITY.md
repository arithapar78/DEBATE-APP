# Feature parity with DebateIt

Based on a browser crawl of DebateIt's public pages (robots.txt respected; signed-in and paid screens were not accessed, so their inner behaviour is inferred from public descriptions). This app is Public Forum only by design: LD and Policy are not included.

| DebateIt feature | Here | Status | Note |
|---|---|---|---|
| Card it (search millions of cards) | Evidence Library + AI search | Partial | Searches your imported cards and live wiki search; no prebuilt corpus |
| Block it (curated weekly blocks) | Block Builder | Partial | Your own and imported blocks; no curated service |
| Case it (contention builder) | Cases | Implemented | |
| Kritiks and Theory library | Learning Center guides | Partial | Concept guides only, no card files |
| Script it | Rhetoric Assistant | Implemented | |
| Cut it extension | Card Cutter + extension | Implemented | Manual load-unpacked install |
| Flow it: flowing, preflow, roadmap, round doc | Live Flow | Implemented | |
| Flow it: blockfile commands | Ctrl+E card/block insert | Implemented | |
| Flow it: partner sharing | — | Not implemented | Local-only; export/import instead |
| Flow it: SpeechDrop rooms, Drive, Dropbox | DOCX export, file import | Blocked | No supported third-party browser API used; upload the DOCX yourself |
| Labs speech drills, streaks, speaks | Speech Drills | Implemented | Lay/flay/tech judge, frontline, crossfire, XP |
| Labs leaderboards | — | Not implemented | Needs a server |
| Speech Review | Speech Review | Partial | Live recording is transcribed; uploaded audio is not |
| Case Review | Case Review | Implemented | |
| Debate timer | Debate Timer | Implemented | |
| Scout it | Tournament Scout | Partial | Paste entries and paradigms; no Tabroom access or strength ranking |
| Find it | Debater Lookup | Partial | Wiki disclosures and Tabroom link; no name index |
| Break it | Break Calculator | Implemented | |
| Seed it | Bracket Predictor | Partial | Paste results; no Tabroom import |
| Learn it starter files | Learning Center | Partial | Original guides and quizzes, no downloadable files |
| Debatillion daily trivia | Debate Games daily challenge | Implemented | |
| Round Robin live multiplayer | Pass-and-play | Partial | Same screen only |
| Build it (feature voting) | Ideas & Bugs | Partial | Personal list and GitHub issues |
| Tutorials (video) | Help Center | Partial | Text only |
| Accounts, pricing | — | Not implemented | Personal use, no accounts |

## From your brief, also not done
Email/Google sign-in, onboarding accounts, team workspaces and roles, comments, document sharing links, real-time collaboration, task assignment, admin moderation, subscriptions, pgvector. All need a backend.
