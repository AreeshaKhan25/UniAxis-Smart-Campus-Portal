// Tiny in-memory TTL cache (single instance; use Redis for multiple instances)
const store = new Map();

function get(key) {
  const e = store.get(key);
  if (!e) return undefined;
  if (Date.now() > e.exp) { store.delete(key); return undefined; }
  return e.val;
}
function set(key, val, ttlMs) { store.set(key, { val, exp: Date.now() + ttlMs }); }
function delPrefix(prefix) { for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k); }

module.exports = { get, set, delPrefix };
