import { readCode } from './code.js';

/** Keeps the sync code in a passkey, so the person's other devices can fetch it with Face ID. */
const random = (): Uint8Array<ArrayBuffer> => crypto.getRandomValues(new Uint8Array(32));

export async function canPasskey(): Promise<boolean> {
  try { return 'PublicKeyCredential' in window && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}
/** Saving the same code again replaces its passkey, so this can't make duplicates. */
export async function savePasskey(code: string): Promise<boolean> {
  try {
    const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), name = `Recalled diary, ${day}`;
    return !!await navigator.credentials.create({ publicKey: {
      challenge: random(), rp: { name: 'Recalled' }, user: { id: new TextEncoder().encode(code), name, displayName: name },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' }
    } });
  } catch { return false; }
}
/** The code from the passkey the person picks, or '' if they stop or there isn't one. */
export async function readPasskey(): Promise<string> {
  try {
    const c = await navigator.credentials.get({ publicKey: { challenge: random(), userVerification: 'required' } }) as PublicKeyCredential | null;
    const id = (c?.response as AuthenticatorAssertionResponse | undefined)?.userHandle;
    return id ? await readCode(new TextDecoder().decode(id)) : '';
  } catch { return ''; }
}
