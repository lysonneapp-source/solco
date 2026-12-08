// Solco fuori da Claude: liste e note restano su questo dispositivo (localStorage).
// Offre la stessa interfaccia che l'app usa dentro Claude (collection, doc, onSnapshot),
// così index.html non cambia. Niente Claude qui: la storia e Riconosci restano spenti.
(() => {
  if (window.claude) return;
  const K = 'solco:db:';
  const subs = new Map();
  const load = c => {try {return JSON.parse(localStorage.getItem(K + c)) || {}} catch {return {}}};
  const save = (c, o) => localStorage.setItem(K + c, JSON.stringify(o));
  const snap = c => ({docs: Object.entries(load(c)).map(([id, v]) => ({id, exists: true, data: () => v}))});
  const fire = c => (subs.get(c) || []).forEach(f => f());
  const listen = (c, f) => {if (!subs.has(c)) subs.set(c, new Set()); subs.get(c).add(f); setTimeout(f); return () => subs.get(c).delete(f)};
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const docRef = (c, id) => ({
    id,
    set: async v => {const o = load(c); o[id] = v; save(c, o); fire(c)},
    delete: async () => {const o = load(c); delete o[id]; save(c, o); fire(c)},
    onSnapshot: cb => listen(c, () => {const v = load(c)[id]; cb({id, exists: v !== undefined, data: () => v})})
  });
  const db = {
    collection: c => ({
      add: async v => {const id = newId(), o = load(c); o[id] = v; save(c, o); fire(c); return {id}},
      doc: id => docRef(c, id),
      onSnapshot: cb => listen(c, () => cb(snap(c)))
    }),
    doc: p => {const [c, id] = p.split('/'); return docRef(c, id)}
  };
  // Copia di sicurezza: iOS cancella i dati quando si toglie l'app dalla Home, quindi liste e note
  // si salvano in un file (in File / iCloud Drive) e si ripristinano dopo. Il ripristino unisce:
  // per ogni lista o nota vince la versione modificata più di recente.
  const COLS = ['liste', 'note'], BK = 'solco:bk';
  const sig = () => {const t = JSON.stringify(COLS.map(load)); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h};
  window.solcoBackup = {
    dump: () => ({app: 'solco', v: 1, at: Date.now(), data: Object.fromEntries(COLS.map(c => [c, load(c)]))}),
    done: () => {try {localStorage.setItem(BK, JSON.stringify({at: Date.now(), sig: sig()}))} catch {}},
    status: () => {
      let b = null; try {b = JSON.parse(localStorage.getItem(BK))} catch {}
      return {n: COLS.reduce((a, c) => a + Object.keys(load(c)).length, 0), at: b && b.at, dirty: !b || b.sig !== sig()};
    },
    restore: o => {
      if (!o || o.app !== 'solco' || !o.data) throw new Error('Questo file non è una copia di Solco.');
      let n = 0;
      for (const c of COLS) {
        const cur = load(c), inc = o.data[c] || {};
        for (const [id, v] of Object.entries(inc)) {
          if (!v || typeof v !== 'object') continue;
          if (!cur[id] || (v.agg || 0) > (cur[id].agg || 0)) {cur[id] = v; n++}
        }
        save(c, cur); fire(c);
      }
      window.solcoBackup.done();
      return n;
    }
  };
  // Chiede al sistema di non sgomberare questi dati per fare spazio
  try {navigator.storage?.persist?.()} catch {}
  // Un'altra scheda aperta che modifica i dati: aggiorna anche questa
  addEventListener('storage', e => {if (e.key && e.key.startsWith(K)) fire(e.key.slice(K.length))});
  window.claude = {use: async n => n === 'db' ? db : n === 'user' ? {isOwner: async () => true} : null};
})();
