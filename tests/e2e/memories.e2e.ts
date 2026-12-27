import { randomUUID } from 'node:crypto';

import { acceptOffer, addHelper, draft, kind, signUp, tok, type User } from './support/stack';

/**
 * Area MEMORY: who an added memory is with once its teller can no longer open
 * the original because of a change of who looks after whom (FN-R4-02, decision
 * 2026-12-12 memory_fixes access/F1). Sam helps look after Alex's Dad and
 * June; Alex helps look after Sam's Uncle Ray. Each test stands alone.
 */
describe('MEMORY: a memory stays with its teller', () => {
  let alex: User;
  let sam: User;
  let dad: string;
  let june: string;
  let ray: string;

  beforeAll(async () => {
    alex = await signUp('Alex', 'memories-access');
    sam = await signUp('Sam', 'memories-access');
    dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });
    june = await alex.api.createProfile({ name: 'June Rivera', label: 'Grandma' });
    ray = await sam.api.createProfile({ name: 'Ray Rivera', label: 'Uncle Ray' });
    await addHelper(alex, dad, sam);
    await addHelper(alex, june, sam);
    await addHelper(sam, ray, alex);
  });

  const peopleOf = async (u: User, id: string) => (await u.api.getStory(id)).people.map((p) => p.id);

  it("US-MEMORY-04: a removed helper keeps their memory, and the original's people lose it (was R4-02)", async () => {
    const original = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} fixed the boat.`, { title: 'Boat' }));
    const memory = await sam.api.createStory({ ...draft(sam.selfId, 'It was my boat too.'), replyTo: original });
    expect(new Set(await peopleOf(sam, memory))).toEqual(new Set([sam.selfId, alex.selfId, dad]));
    await alex.api.revokeManager(dad, sam.accountId);
    expect(await kind(sam.api.getStory(original))).toBe('not_found');
    expect(await peopleOf(sam, memory)).toEqual([sam.selfId]);
    expect(await kind(alex.api.getStory(memory))).toBe('not_found');
    expect((await alex.api.listMemories(original)).map((m) => m.id)).toEqual([]);
  });

  it('US-MEMORY-04: a helper who steps down keeps only their own memory', async () => {
    const original = await alex.api.createStory(draft(alex.selfId, `${tok('Grandma', june)} made pie.`, { title: 'Pie' }));
    const memory = await sam.api.createStory({ ...draft(sam.selfId, 'Cherry, every time.'), replyTo: original });
    await sam.api.revokeManager(june, sam.accountId);
    expect(await peopleOf(sam, memory)).toEqual([sam.selfId]);
    expect(await kind(alex.api.getStory(memory))).toBe('not_found');
  });

  it('US-MEMORY-04: after handing a page over, the sender keeps only their own memory', async () => {
    // Told in Uncle Ray's words by Alex, who helps look after him; Sam is not in it.
    const original = await alex.api.createStory(
      draft(ray, `I built the porch with ${tok('Alex', alex.selfId)}.`, { title: 'The porch' }),
    );
    const memory = await sam.api.createStory({ ...draft(sam.selfId, 'I painted it.'), replyTo: original });
    expect((await alex.api.listMemories(original)).map((m) => m.id)).toEqual([memory]);
    await sam.api.transferOwnership(ray, { accountId: alex.accountId });
    await acceptOffer(alex, ray);
    expect(await kind(sam.api.getStory(original))).toBe('not_found');
    expect(await peopleOf(sam, memory)).toEqual([sam.selfId]);
    expect(await kind(alex.api.getStory(memory))).toBe('not_found');
  });

  it('US-OFFLINE-06: adding the same memory twice adds one', async () => {
    const bea = await alex.api.createProfile({ name: 'Bea Rivera', label: 'Aunt Bea' });
    await addHelper(alex, bea, sam);
    const original = await alex.api.createStory(draft(alex.selfId, `${tok('Aunt Bea', bea)} kept bees.`, { title: 'Bees' }));
    const memory = { ...draft(sam.selfId, 'I was stung twice.'), replyTo: original, saveKey: randomUUID() };
    const first = await sam.api.createStory(memory);
    expect(await sam.api.createStory(memory)).toBe(first);
    expect((await alex.api.listMemories(original)).map((m) => m.id)).toEqual([first]);
    expect(new Set(await peopleOf(sam, first))).toEqual(new Set([sam.selfId, alex.selfId, bea]));
  });
});
