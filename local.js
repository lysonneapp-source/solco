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
  // Un'altra scheda aperta che modifica i dati: aggiorna anche questa
  addEventListener('storage', e => {if (e.key && e.key.startsWith(K)) fire(e.key.slice(K.length))});
  window.claude = {use: async n => n === 'db' ? db : n === 'user' ? {isOwner: async () => true} : null};
})();
