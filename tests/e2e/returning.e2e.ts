import { dayKey } from '@/domain/returning';

import { addHelper, draft, kind, nobody, refusal, signedOut, signIn, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area RESURF: what my own Home may bring up, through the app's own client.
 * Ola looks after Gran and Pim helps; Quin is a stranger. Which older story
 * comes back depends on when it was added, so those rules are checked in
 * supabase/tests/database/returning.test.sql.
 */
describe('RESURF: what my own Home may bring up', () => {
  let ola: User;
  let pim: User;
  let quin: User;
  let gran: string;
  let jam: string;

  beforeAll(async () => {
    ola = await signUp('Ola', 'returning');
    pim = await signUp('Pim', 'returning');
    quin = await signUp('Quin', 'returning');
    gran = await ola.api.createProfile({ name: 'June Marsh', label: 'Gran' });
    await addHelper(ola, gran, pim);
    const month = new Date().getMonth() + 1;
    jam = await ola.api.createStory(draft(ola.selfId, `${tok('Gran', gran)} made plum jam.`, { title: 'Jam', occurred: { from: { year: 1998, month } } }));
  });

  it('US-RESURF-04: who my Home is quiet about is mine alone, and is still so on a new phone', async () => {
    expect(await ola.api.homeQuiet()).toEqual([]);
    await ola.api.setHomeQuiet(gran, true);
    expect(await ola.api.homeQuiet()).toEqual([gran]);
    expect(await pim.api.homeQuiet()).toEqual([]);
    expect(await (await signIn(ola.email)).api.homeQuiet()).toEqual([gran]);
    // Her stories are where they were.
    expect(await visibleTitles(ola.api, gran)).toEqual(['Jam']);
    await ola.api.setHomeQuiet(gran, false);
    expect(await ola.api.homeQuiet()).toEqual([]);
  });

  it('US-RESURF-04: someone marked as remembered just now is quiet until I say otherwise', async () => {
    const lou = await ola.api.createProfile({ name: 'Lou Marsh', label: 'Uncle Lou' });
    await ola.api.setRemembered(lou, true);
    expect(await ola.api.homeQuiet()).toEqual([lou]);
    await ola.api.setHomeQuiet(lou, false);
    expect(await ola.api.homeQuiet()).toEqual([]);
  });

  it('US-RESURF-04: a stranger can choose nothing about a person or story they can’t see, and learns nothing', async () => {
    const person = await refusal(quin.api.setHomeQuiet(gran, true));
    expect(person).toEqual({ kind: 'not_found', message: "This person isn't available." });
    expect(await refusal(quin.api.setHomeQuiet(nobody(), true))).toEqual(person);
    const story = await refusal(quin.api.dontBringBack(jam));
    expect(story).toEqual({ kind: 'not_found', message: "This story isn't available." });
    expect(await refusal(quin.api.dontBringBack(nobody()))).toEqual(story);
  });

  it('US-RESURF-01: a story added today isn’t an older story, and a story put away stays readable', async () => {
    expect(await ola.api.storyFromThisMonth(dayKey())).toBeNull();
    await ola.api.dontBringBack(jam);
    expect(await ola.api.getStory(jam)).toMatchObject({ title: 'Jam' });
  });

  it('US-AUTH-04: a signed-out visitor can call none of it', async () => {
    const { api } = signedOut();
    for (const call of [() => api.homeQuiet(), () => api.setHomeQuiet(gran, true), () => api.dontBringBack(jam), () => api.storyFromThisMonth(dayKey())])
      expect(['forbidden', 'unauthenticated']).toContain(await kind(call()));
  });
});
