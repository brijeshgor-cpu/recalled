/** The sync code, and the keys that come from it. Nothing else can open the synced copy. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const utf8 = new TextEncoder();
const sha = async (b: BufferSource): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
export const toBase64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const fromBase64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

function spell(bytes: Uint8Array): string {
  let bits = 0, n = 0, out = '';
  for (const b of bytes) { n = (n << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; out += LETTERS[(n >> bits) & 31]; } n &= (1 << bits) - 1; }
  return bits ? out + LETTERS[(n << (5 - bits)) & 31] : out;
}
const checkOf = async (body: string): Promise<string> => { const h = await sha(utf8.encode(body)); return LETTERS[h[0]! & 31]! + LETTERS[h[1]! & 31]!; };

export async function newCode(): Promise<string> { const body = spell(crypto.getRandomValues(new Uint8Array(16))); return body + await checkOf(body); }
export const showCode = (c: string): string => c.replace(/(.{4})(?=.)/g, '$1 ');
/** Forgives spaces, dashes, small letters and O, I or L. Returns '' if there is a mistake in it. */
export async function readCode(typed: string): Promise<string> {
  const c = typed.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
  return c.length === 28 && [...c].every((x) => LETTERS.includes(x)) && await checkOf(c.slice(0, 26)) === c.slice(26) ? c : '';
}

export interface Keys { token: string; name: (id: string) => Promise<string>; seal: (k: string, data: unknown) => Promise<string>; open: (k: string, v: string) => Promise<unknown> }
export async function keysFrom(code: string): Promise<Keys> {
  const root = await crypto.subtle.importKey('raw', utf8.encode(code), 'HKDF', false, ['deriveBits']);
  const derive = async (use: string): Promise<ArrayBuffer> => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: utf8.encode('recalled sync 1 ' + use) }, root, 256);
  const aes = await crypto.subtle.importKey('raw', await derive('data'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const mac = await crypto.subtle.importKey('raw', await derive('names'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return {
    token: [...new Uint8Array(await derive('sign in'))].map((b) => b.toString(16).padStart(2, '0')).join(''),
    name: async (id) => toBase64(new Uint8Array(await crypto.subtle.sign('HMAC', mac, utf8.encode(id)))),
    // The record's name is sealed in too, so the server can't swap one record for another unnoticed.
    seal: async (k, data) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(k) }, aes, utf8.encode(JSON.stringify(data)))), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return toBase64(all); },
    open: async (k, v) => { const b = fromBase64(v); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: utf8.encode(k) }, aes, b.subarray(12)))); }
  };
}
