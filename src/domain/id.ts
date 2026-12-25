/** crypto.randomUUID istnieje tylko w bezpiecznym kontekście, a podgląd przez http://192.168… nim nie jest. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
