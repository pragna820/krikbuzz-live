// Small in-memory facts for the admin dashboard. They reset when the server restarts.
// The text of a blocked message is never kept.
export const blocked = { count: 0, recent: [] };
export const live = { viewers: () => 0 }; // set by server.js

export function recordBlocked(name) {
  blocked.count += 1;
  blocked.recent = [{ name, at: new Date().toISOString() }, ...blocked.recent].slice(0, 5);
}
