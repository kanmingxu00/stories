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

  it('says "hand over" on the button, the confirm, the give sheet and the incoming card', () => {
    expect(source).toMatch(/label="Hand over"/);
    expect(source).toMatch(/`Hand over \$\{profile\.name\}'s page to \$\{name\}\?`/);
    expect(source).toMatch(/text: 'Yes, hand over'/);
    expect(source).toMatch(/title=\{`Hand over \$\{name\}'s page`\}/);
    expect(source).toMatch(/wants to hand over \$\{offer\.profileName\}'s page to you/);
  });
});
