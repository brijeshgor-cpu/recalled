# Face ID sync (0.5.0)

**Why:** linking a second device should not need a code typed in. A device cannot link itself with no action at all: the site is public, so it has to learn whose diary to open.

**Chosen:** a passkey whose user handle *is* the sync code. Apple shares passkeys between a person's devices through iCloud Keychain, and Face ID or Touch ID hands the code back. Nothing changes on the server, and a diary already synced by code can gain a passkey.

**Rejected:** deriving a key from the passkey (PRF): needs iOS 18, a second prompt when setting up, and can't carry an existing code. Accounts: a login to run and weaker privacy.

**Trade-off:** WebAuthn does not promise to treat a user handle as secret. Here it sits in the device's own passkey store, so it is about as safe as the code saved in a password manager. The app asks only for the device's own store with Face ID required, never a USB key.

- Two buttons, **Set up sync** and **Link this device**. One button can't tell "no passkey yet" from "cancelled", and guessing would make two separate diaries.
- Linking by passkey also creates the synced copy if it isn't there, so an interrupted set-up is finished by tapping Link.
- The code stays as a fallback and a backup.
