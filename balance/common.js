// 밸런스 게임 공용 코드: 캐릭터, 배치 계산, 실시간 연결
window.BQ = (() => {
  const SUPABASE_URL = 'https://aptvbydrycmfygdgqckk.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_MytsJtR1YYK2HHjk1dQ8Dg_ubPN-7tT';
  const CHANNEL = 'huons-balance-v1';

  const CHARS = {
    owl:     { emoji: '🦉', name: '올빼미', desc: '밤에 몰입하는 집중형', color: '#8b5cf6' },
    bee:     { emoji: '🐝', name: '꿀벌',   desc: '부지런한 실행형',     color: '#f59e0b' },
    fox:     { emoji: '🦊', name: '여우',   desc: '머리 쓰는 전략형',    color: '#ef4444' },
    turtle:  { emoji: '🐢', name: '거북이', desc: '꼼꼼한 완벽형',       color: '#10b981' },
    dolphin: { emoji: '🐬', name: '돌고래', desc: '소통하는 협업형',     color: '#3b82f6' },
  };

  // 필드 안 구역 (필드 기준 %)
  const ZONES = {
    A:     { x0: 4,  x1: 46, y0: 46, y1: 74 },
    B:     { x0: 54, x1: 96, y0: 46, y1: 74 },
    wait:  { x0: 4,  x1: 96, y0: 85, y1: 96 },
    plaza: { x0: 4,  x1: 96, y0: 18, y1: 92 },
  };

  const isLocal = new URLSearchParams(location.search).has('local');

  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) / 4294967295;
  }

  // 구역 안에 사람들을 격자로 배치 → { id: {x, y} } (%)
  function placeIn(zone, ids, fieldW, fieldH, out) {
    const n = ids.length;
    if (!n) return;
    const wPx = (zone.x1 - zone.x0) / 100 * fieldW;
    const hPx = (zone.y1 - zone.y0) / 100 * fieldH;
    let cols = Math.max(1, Math.round(Math.sqrt(n * wPx / Math.max(hPx, 1))));
    cols = Math.min(cols, n);
    const rows = Math.ceil(n / cols);
    const cw = (zone.x1 - zone.x0) / cols, ch = (zone.y1 - zone.y0) / rows;
    ids.forEach((id, i) => {
      const r = Math.floor(i / cols), c = i % cols;
      const inRow = r === rows - 1 ? n - r * cols : cols;
      const offset = (cols - inRow) * cw / 2; // 마지막 줄 가운데 정렬
      const jx = (hash(id + 'x') - 0.5) * cw * 0.3, jy = (hash(id + 'y') - 0.5) * ch * 0.3;
      out[id] = { x: zone.x0 + offset + (c + 0.5) * cw + jx, y: zone.y0 + (r + 0.5) * ch + jy };
    });
  }

  // sideOf(p) 가 'A' | 'B' | null 을 돌려줌
  function layout(players, mode, fieldW, fieldH, sideOf, plaza, zones) {
    const Z = Object.assign({}, ZONES, zones || {});
    const out = {};
    const ids = players.map(p => p.id).sort((a, b) => (players.find(p => p.id === a).joined || 0) - (players.find(p => p.id === b).joined || 0) || a.localeCompare(b));
    if (mode === 'plaza') { placeIn(plaza || ZONES.plaza, ids, fieldW, fieldH, out); return out; }
    const byId = Object.fromEntries(players.map(p => [p.id, p]));
    const g = { A: [], B: [], wait: [] };
    ids.forEach(id => { const s = sideOf(byId[id]); g[s === 'A' || s === 'B' ? s : 'wait'].push(id); });
    for (const k of ['A', 'B', 'wait']) placeIn(Z[k], g[k], fieldW, fieldH, out);
    return out;
  }

  // 캐릭터 DOM 그리기/옮기기
  function renderAvatars(field, players, pos, opts = {}) {
    const seen = new Set();
    for (const p of players) {
      seen.add(p.id);
      let el = field.querySelector(`[data-pid="${CSS.escape(p.id)}"]`);
      const c = CHARS[p.char] || CHARS.owl;
      if (!el) {
        el = document.createElement('div');
        el.className = 'av';
        el.dataset.pid = p.id;
        el.innerHTML = `<div class="av-body"><span class="av-emoji"></span><span class="av-badge"></span></div><div class="av-name"></div>`;
        const start = pos[p.id] || { x: 50, y: 50 };
        el.style.left = start.x + '%'; el.style.top = start.y + '%';
        el.classList.add('pop');
        field.appendChild(el);
      }
      el.querySelector('.av-emoji').textContent = c.emoji;
      el.querySelector('.av-body').style.background = c.color;
      el.querySelector('.av-name').textContent = p.name;
      el.classList.toggle('me', p.id === opts.meId);
      const badge = opts.badge ? opts.badge(p) : '';
      el.querySelector('.av-badge').textContent = badge;
      el.querySelector('.av-badge').style.display = badge ? '' : 'none';
      const to = pos[p.id];
      if (to) {
        const nl = to.x.toFixed(2) + '%', nt = to.y.toFixed(2) + '%';
        if (el.style.left !== nl || el.style.top !== nt) {
          el.style.left = nl; el.style.top = nt;
          el.classList.remove('walking'); void el.offsetWidth; el.classList.add('walking');
          clearTimeout(el._wt); el._wt = setTimeout(() => el.classList.remove('walking'), 900);
        }
      }
    }
    field.querySelectorAll('.av').forEach(el => { if (!seen.has(el.dataset.pid)) el.remove(); });
  }

  // ---------- 실시간 연결 ----------
  function supabaseRoom(key, h) {
    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 30 } } });
    const ch = client.channel(CHANNEL, { config: { presence: { key }, broadcast: { self: false } } });
    let mine = null, subscribed = false;
    const emitPlayers = () => {
      const st = ch.presenceState();
      const list = Object.entries(st).map(([id, metas]) => ({ ...metas[metas.length - 1], id }))
        .filter(p => p.role !== 'host' && p.name);
      h.onPlayers && h.onPlayers(list);
    };
    ch.on('presence', { event: 'sync' }, emitPlayers);
    for (const ev of ['state', 'hello']) ch.on('broadcast', { event: ev }, m => h.onBroadcast && h.onBroadcast(ev, m.payload));
    ch.subscribe(status => {
      subscribed = status === 'SUBSCRIBED';
      h.onStatus && h.onStatus(status);
      if (subscribed && mine) ch.track(mine);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && subscribed && mine) ch.track(mine); });
    return {
      track(d) { mine = d; if (subscribed) ch.track(d); },
      send(event, payload) { if (subscribed) ch.send({ type: 'broadcast', event, payload }); },
    };
  }

  // 같은 브라우저 탭끼리 테스트용 (?local)
  function localRoom(key, h) {
    const bc = new BroadcastChannel('bq-local');
    const peers = new Map();
    let mine = null;
    const emit = () => h.onPlayers && h.onPlayers([...peers.entries()].map(([id, v]) => ({ ...v.data, id })).filter(p => p.role !== 'host' && p.name));
    const post = () => mine && bc.postMessage({ t: 'pres', key, data: mine });
    bc.onmessage = e => {
      const m = e.data;
      if (m.t === 'pres') { peers.set(m.key, { data: m.data, ts: Date.now() }); emit(); }
      else if (m.t === 'bye') { peers.delete(m.key); emit(); }
      else if (m.t === 'who') post();
      else if (m.t === 'bc') h.onBroadcast && h.onBroadcast(m.event, m.payload);
    };
    setInterval(() => {
      post();
      if (mine) peers.set(key, { data: mine, ts: Date.now() });
      let ch = false;
      for (const [k, v] of peers) if (Date.now() - v.ts > 6000) { peers.delete(k); ch = true; }
      if (ch) emit();
    }, 1500);
    addEventListener('pagehide', () => bc.postMessage({ t: 'bye', key }));
    setTimeout(() => { h.onStatus && h.onStatus('SUBSCRIBED'); bc.postMessage({ t: 'who' }); }, 50);
    return {
      track(d) { mine = d; peers.set(key, { data: d, ts: Date.now() }); post(); emit(); },
      send(event, payload) { bc.postMessage({ t: 'bc', event, payload }); },
    };
  }

  function createRoom(key, h) { return isLocal ? localRoom(key, h) : supabaseRoom(key, h); }

  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  return { CHARS, ZONES, layout, renderAvatars, createRoom, esc, isLocal };
})();
