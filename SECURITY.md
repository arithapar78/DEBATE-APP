# Security and privacy

- **API key:** kept in this browser's localStorage, sent only to api.anthropic.com. Not in the repo, build or backups. Anyone with access to your browser profile (or a malicious extension) can read it. Set a spend limit in the Anthropic Console too; the in-app cap is only a convenience.
- **Tabroom password:** never stored. Sent over HTTPS to api.opencaselist.com, or through your own relay if you set one up. The relay logs nothing; its session token is kept in this browser. Its origin check stops other websites, not someone calling it directly, who would still need a valid login.
- **XSS:** imported HTML is sanitised with DOMPurify; production build ships a Content-Security-Policy limiting scripts to this site and network calls to the two APIs.
- **Uploads:** parsed locally, 15 MB limit (audio 50 MB).
- **Prompt injection:** imported text is wrapped and marked as data; the model has no tools, so it cannot act on anything.
- **Extension:** reads a page only when you open it (`activeTab`); it has no wiki access; the content script runs only on this site and localhost.
- **Audio:** stored locally and deletable. Live transcription uses the browser's speech service (Chrome sends audio to Google).
- **Students:** only publicly disclosed wiki data is shown; nothing extra is collected.
- **Deletion and export:** Settings → Your data.
- **Not applicable:** SQL injection, CSRF, server SSRF and server authorisation (there is no server).

Note: GitHub Pages sites on `<user>.github.io` share one origin, so other Pages projects of the same account could read this app's storage. Only publish projects you trust there, or use a custom domain.
