/**
 * A random v4 UUID for one draft's saves (US-OFFLINE-06). Hermes has no
 * crypto.randomUUID, and this isn't a secret: the server looks a key up only
 * among the caller's own stories.
 */
export function newKey(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const n = Math.floor(Math.random() * 16);
    return (c === 'x' ? n : (n % 4) + 8).toString(16);
  });
}
