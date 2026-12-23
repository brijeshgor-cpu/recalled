# Sync between devices (0.4.0)

**Why:** use one diary on a phone and a tablet. Optional; without it nothing changes.

**Chosen:** a small Cloudflare Worker with a D1 database on the owner's account. **Rejected:** a private GitHub repo (an access key on every device, and whole-file clashes).

- **The code.** 128 random bits plus a check, shown as seven groups of four. It is the only secret. From it each device derives a sign-in token, an AES-GCM key and a key that disguises record names (HKDF-SHA-256). The server stores a hash of the token and unreadable records.
- **Records.** One per title. Each has a server sequence number. A push names the number it is replacing and is refused if another device got there first; the device then pulls, merges and tries again. Nothing is overwritten blindly.
- **Merging.** The later edit of a title wins. Every local change stamps `updated` higher than before, undo and restore included. Deletions are sent only when someone actually deleted something. A title that is merely missing (browser cleared its data) is fetched again, never deleted elsewhere.
- **Same title added on two devices** (same type, name and year): joined into one, keeping both sets of dates, notes, tags and people.
- **When:** on opening, on returning to the app, on reconnecting, and shortly after a change.
- **Limits:** 20 synced diaries, 20,000 records each, so a stranger cannot fill the database. A stranger who finds the address can waste the free daily allowance, but cannot read or change anything.
- `SYNC_URL` in `src/config.ts` is empty until the service exists. While it is empty the app shows nothing about sync.
