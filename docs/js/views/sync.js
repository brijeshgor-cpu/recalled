import { showCode } from '../code.js';
import { SYNC_URL } from '../config.js';
import { lasting } from '../store.js';
import { S } from '../state.js';
import { html } from '../ui.js';
export const canSync = () => !!SYNC_URL && lasting;
/** What this device calls its lock. An iPad says it is a Mac, and may have either kind. */
const lock = () => {
    const ua = navigator.userAgent;
    return /iPhone/.test(ua) ? 'Face ID' : /iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'Face ID or Touch ID' : /Mac/.test(ua) ? 'Touch ID' : 'your screen lock';
};
function status() {
    const { busy, error } = S.sync, at = S.link?.at;
    if (busy)
        return 'Syncing…';
    if (error === 'offline')
        return 'Waiting for a connection. Your changes are safe here until then.';
    if (error === 'full')
        return 'The synced copy is full, so new titles stay on this device only.';
    if (error)
        return 'Sync isn’t working right now. It will try again.';
    if (!at)
        return 'Not synced yet.';
    const d = new Date(at), today = d.toDateString() === new Date().toDateString();
    return `Up to date. Last synced ${today ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', '}${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.`;
}
export function syncSection() {
    if (!canSync())
        return '';
    const y = S.sync, note = y.note && html `<p class="synced" role="status">${y.note}</p>`;
    if (!S.link) {
        return html `<section id="sync"><h2>Sync</h2><p class="quiet">See the same diary on your phone and tablet. Titles are scrambled before they leave this device, so only your devices can read them.${y.passkey ? ' Set it up on your first device, then link the others to it.' : ''}</p>
      ${note}${y.passkey && !y.byCode ? html `<button class="soft wide first" data-do="passkey-new" ${y.busy ? html `disabled` : ''}>Set up with ${lock()}</button>
      <p class="quiet first">Already set it up on another device? Use this instead, or you’ll have two separate diaries.</p><button class="soft wide first" data-do="passkey-link" ${y.busy ? html `disabled` : ''}>Link with ${lock()}</button>
      <button class="line" data-do="by-code">Use a code instead</button>` : html `<button class="soft wide first" data-do="sync-start" ${y.busy ? html `disabled` : ''}>${y.passkey ? 'Start with a code' : 'Sync my devices'}</button>
      <label class="field"><span>Have a code?</span><input id="sync-code" value="${y.typed}" placeholder="Enter it here" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false"></label>
      ${y.typed.trim() && html `<button class="soft wide" data-do="sync-join" ${y.busy ? html `disabled` : ''}>Link this device</button>`}`}</section>`;
    }
    return html `<section id="sync"><h2>Sync</h2><p role="status">${status()}</p>${note}
    ${y.show ? html `<div class="ask"><b>Your sync code</b><p class="code">${showCode(S.link.code)}</p><p class="quiet">On your other device, open Settings and enter this code. Keep a copy somewhere safe: anyone with it can read your diary, and it can’t be recovered if you lose it and all your devices.</p><div class="pair"><button class="soft" data-do="sync-copy">Copy it</button><button class="soft" data-do="sync-show">Hide it</button></div></div>`
        : html `<div class="pair"><button class="soft" data-do="sync-now" ${y.busy ? html `disabled` : ''}>Sync now</button><button class="soft" data-do="sync-show">Show my code</button></div>`}
    ${y.passkey && !S.link.passkey && html `<button class="line" data-do="passkey-add" ${y.busy ? html `disabled` : ''}>Add ${lock()}, so other devices don’t need the code</button>`}
    ${y.passkey && html `<p class="quiet first">Titles missing from your other device? You may have set up each one separately. This joins them, and keeps the titles from both.</p><button class="soft wide first" data-do="passkey-link" ${y.busy ? html `disabled` : ''}>Join with ${lock()}</button>`}
    ${S.confirm === 'sync' ? html `<div class="ask"><b>Stop syncing?</b><p class="quiet">Your titles stay on this device either way.</p><button class="soft wide first" data-do="sync-off">Stop on this device</button><button class="soft wide danger first" data-do="sync-erase">Stop everywhere and erase the synced copy</button><button class="text" data-do="confirm" data-v="">Keep syncing</button></div>`
        : html `<button class="line" data-do="confirm" data-v="sync">Stop syncing</button>`}</section>`;
}
