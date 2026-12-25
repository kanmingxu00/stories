import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

/**
 * Signing out has one door, `useSignOut` (REL-5): it asks first, works with no
 * signal and clears what the phone keeps. A second one would skip some of that.
 */
const src = join(__dirname, '..', '..');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : files(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const CALL = /\bauth\s*\??\.\s*signOut\s*\(|\{[^}]*\bsignOut\b[^}]*\}\s*=\s*(useApis\(\)\.)?auth\b/;

describe('US-AUTH-03 signing out has one door', () => {
  // src/api holds the implementation itself.
  const all = files(src).filter((f) => !relative(src, f).startsWith('api/'));

  it('US-AUTH-03 only useSignOut calls auth.signOut', () => {
    const calls = all.filter((f) => CALL.test(readFileSync(f, 'utf8'))).map((f) => relative(src, f));
    expect(calls).toEqual(['auth/useSignOut.ts']);
  });
});
