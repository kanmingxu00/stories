import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * VC-21 (D9): handing a page to someone else is one act, so it has one verb
 * ("hand over") on the person page, its confirm, the give sheet and the card
 * the receiver sees. Role nouns (owner, manager) are untouched.
 */
const root = join(__dirname, '..', '..', '..');
const files = ['src/app/person/[id]/index.tsx', 'src/app/person/[id]/give.tsx', 'src/ui/Waiting.tsx'];
const source = files.map((f) => readFileSync(join(root, f), 'utf8')).join('\n');

describe('ownership transfer wording (VC-21)', () => {
  it('uses no other verb for the transfer', () => {
    expect(source).not.toMatch(/Make owner|their profile|Someone else|wants you to look after/);
  });
});
