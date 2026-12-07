// 밸런스 게임 공용 코드: 캐릭터, 배치 계산, 실시간 연결
window.BQ = (() => {
  const SUPABASE_URL = 'https://aptvbydrycmfygdgqckk.supabase.co';
  // 실시간(Realtime) 연결은 예전 형식 공개 키(anon)가 가장 확실하게 됨. 공개용 키라 페이지에 있어도 괜찮음.
  const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwdHZieWRyeWNtZnlnZGdxY2trIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIzODg3MDMsImV4cCI6MjEwNzk2NDcwM30.sGbkXmcQCqpvyyaTXMwW-bKQ-xRkGQEPQuejmJ58A0I';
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

  // 무대는 항상 1600x900 (16:9). 화면 크기에 맞춰 통째로 줄이고 늘림 → 폰과 빔 화면 배치가 똑같음
  const STAGE_W = 1600, STAGE_H = 900;
  function fitStage(wrap, stage) {
    const fit = () => {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      const sc = Math.min(w / STAGE_W, h / STAGE_H);
      const x = (w - STAGE_W * sc) / 2, y = (h - STAGE_H * sc) / 2;
      stage.style.transform = `translate(${x}px, ${y}px) scale(${sc})`;
    };
    fit();
    addEventListener('resize', fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
  }

  function summaryHtml(Q, results) {
    let html = '<h2>📊 우리 동기들의 회사생활 & 업무스타일</h2>';
    Q.forEach((q, i) => {
      const r = (results || {})[i] || { a: 0, b: 0 };
      const tot = r.a + r.b;
      const pa = tot ? Math.round(r.a / tot * 100) : 50, pb = tot ? 100 - pa : 50;
      const cls = r.a > r.b ? 'win-a' : r.b > r.a ? 'win-b' : '';
      html += `<div class="srow ${cls}"><div class="no">${i + 1}</div><div class="la">${esc(q.a.sub)} ${esc(q.a.main)}</div>
        <div class="bar"><div class="a" style="width:${pa}%">${tot ? `A ${r.a}명` : ''}</div><div class="b" style="width:${pb}%">${tot ? `${r.b}명 B` : ''}</div></div>
        <div class="lb">${esc(q.b.sub)} ${esc(q.b.main)}</div></div>`;
    });
    return html;
  }

  const isLocal = new URLSearchParams(location.search).has('local');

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
      out[id] = { x: zone.x0 + offset + (c + 0.5) * cw, y: zone.y0 + (r + 0.5) * ch };
    });
  }

  // sideOf(p) 가 'A' | 'B' | null 을 돌려줌
  function layout(players, mode, fieldW, fieldH, sideOf, plaza, zones) {
    const Z = Object.assign({}, ZONES, zones || {});
    const out = {};
    const ids = players.slice().sort((a, b) => (a.joined || 0) - (b.joined || 0) || a.id.localeCompare(b.id)).map(p => p.id);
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
    for (const ev of ['state', 'hello', 'reset']) ch.on('broadcast', { event: ev }, m => h.onBroadcast && h.onBroadcast(ev, m.payload));
    ch.subscribe((status, err) => {
      subscribed = status === 'SUBSCRIBED';
      if (err) console.warn('realtime', status, err);
      h.onStatus && h.onStatus(status, err);
      if (subscribed && mine) ch.track(mine);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && subscribed && mine) ch.track(mine); });
    return {
      track(d) { mine = d; if (subscribed) ch.track(d); },
      untrack() { mine = null; if (subscribed) ch.untrack(); },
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
      untrack() { mine = null; peers.delete(key); bc.postMessage({ t: 'bye', key }); emit(); },
      send(event, payload) { bc.postMessage({ t: 'bc', event, payload }); },
    };
  }

  function createRoom(key, h) { return isLocal ? localRoom(key, h) : supabaseRoom(key, h); }

  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  return { CHARS, ZONES, STAGE_W, STAGE_H, fitStage, summaryHtml, layout, renderAvatars, createRoom, esc, isLocal };
})();
