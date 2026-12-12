# V6.0.58 data protection
- Local-first account journal; original V6.0.57 local/pending/conflict keys are not deleted.
- Remember last account only for offline recognition; server authentication still required.
- Revision compare-and-set and idempotent last write ID; retries never silently discard local.
- Explicit conflict selection, both snapshots archived, local backup export.
- Web Locks to block concurrent same-account tabs where available. Per-page draft fallback.
- No automatic merging of conflicting game snapshots, no economic rules changes.
- Offline reload requires HTML, assets and module cache; service worker and real Pi Browser testing are separate acceptance gates. Never clear browser data to recover.
- Test network loss, reload, session expiry, two devices, lost response, storage quota, legacy migration and logout before production.
