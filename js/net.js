// Player-to-player connections. The host's browser is the server; PeerJS only introduces people to each other.
const PRE = 'heistfall-v18-';
export const PUBLIC = ['PUB1', 'PUB2', 'PUB3', 'PUB4', 'PUB5'];
export const newCode = () => Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.random() * 20 | 0]).join('');
export const nextCode = c => [...c].map(l => 'BCDFGHJKLMNPQRSTVWXZ'['BCDFGHJKLMNPQRSTVWXZ'.indexOf(l) + 1] || 'B').join('');
let peer = null;
export const net = { role: 'solo', code: '', conns: new Map(), host: null, onJoin() {}, onMsg() {}, onLeave() {}, onLost() {} };

export function leave() { const p = peer; peer = null; net.role = 'solo'; net.code = ''; net.host = null; net.conns.clear(); if (p) p.destroy(); }

// PeerJS takes a second to start, so the menu does not wait for it
let pj; const intro = () => pj ||= window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/peerjs.min.js'; s.onload = ok; s.onerror = () => { pj = null; s.remove(); no(Error('Could not load the online part. Solo still works.')); }; document.head.append(s); });
// resolves true when this browser now owns the room, false if somebody else has it
export async function host(code) {
  leave(); await intro();
  return new Promise((ok, no) => {
    const p = peer = new window.Peer(PRE + code), to = setTimeout(() => { p.destroy(); no(Error('The matchmaking service did not answer.')); }, 9000);
    p.on('open', () => { clearTimeout(to); net.role = 'host'; net.code = code; ok(true); });
    p.on('error', e => { if (net.role === 'host' && peer === p) return; clearTimeout(to); p.destroy(); e.type === 'unavailable-id' ? ok(false) : no(e); });
    p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { if (peer === p && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    let n = 1;
    p.on('connection', c => {
      const id = 'g' + n++; let hi = false;
      const gone = () => { if (net.conns.delete(id)) net.onLeave(id); };
      c.on('data', d => { if (!d || typeof d !== 'object') return; if (!hi) { if (d.t !== 'hi') return; hi = true; net.conns.set(id, c); if (net.onJoin(id, d) === false) net.conns.delete(id); } else if (net.conns.has(id)) net.onMsg(id, d); });
      c.on('close', gone); c.on('error', () => { if (!c.open) gone(); });
      c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') gone(); });
    });
  });
}

// resolves 'ok' | 'none' (no such room) | 'full' | 'slow' (could not connect)
export async function join(code, hello, wait = 8000) {
  leave(); try { await intro(); } catch { return 'slow'; }
  return new Promise(ok => {
    const p = peer = new window.Peer(); let done = false, c = null;
    const end = r => { if (done) return; done = true; clearTimeout(to); if (r !== 'ok') { if (peer === p) peer = null; p.destroy(); } ok(r); };
    const to = setTimeout(() => end('slow'), wait);
    p.on('error', e => end(e.type === 'peer-unavailable' ? 'none' : 'slow'));
    p.on('open', () => {
      c = p.connect(PRE + code, { reliable: false, serialization: 'json' });
      c.on('open', () => c.send({ t: 'hi', ...hello }));
      const lost = () => { if (!done) end('slow'); else if (peer === p) { leave(); net.onLost(); } };
      c.on('data', d => {
        if (!d || typeof d !== 'object') return;
        if (d.t === 'full' || d.t === 'old') return end(d.t);
        if (!done && d.t === 'round') { net.role = 'guest'; net.code = code; net.host = c; end('ok'); }
        if (done && peer === p) net.onMsg('h', d);
      });
      c.on('close', lost); c.on('error', () => { if (!c.open) lost(); }); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') lost(); });
    });
  });
}
const ready = c => c?.open && c.dataChannel?.readyState === 'open';
export const toHost = m => { if (ready(net.host)) net.host.send(m); };
export const to = (id, m) => { const c = net.conns.get(id); if (ready(c)) c.send(m); };
// position updates are skipped for anyone whose connection is backed up; the next one replaces them
export const all = (m, skippable) => { for (const c of net.conns.values()) if (ready(c) && !(skippable && c.dataChannel.bufferedAmount > 60000)) c.send(m); };
