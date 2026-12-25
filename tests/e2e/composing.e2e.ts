import { canChangeStory } from '@/domain/authorship';
import { composeBody } from '@/domain/people';
import type { OccurredDate } from '@/domain/types';

import { addHelper, draft, kind, nobody, refusal, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area STORY / MENTION / DATE: writing a story, the rule that every story
 * mentions someone else, and fuzzy "when it happened" dates.
 * Hale is unrelated to Ada's family until the last block makes him a manager of Dad.
 */
describe('STORY, MENTION, DATE: composing a story', () => {
  let ada: User;
  let hale: User;
  let dad: string;
  let gran: string;

  const MENTION_RULE = 'Stories here are always about someone. Mention at least one other person with @.';

  beforeAll(async () => {
    ada = await signUp('Ada', 'composing');
    hale = await signUp('Hale', 'composing');
    dad = await ada.api.createProfile({ name: 'Walter Marsh', label: 'Dad' });
    gran = await ada.api.createProfile({ name: 'June Marsh' });
  });

  describe('writing', () => {
    it('US-COMPOSE-01: I write a story as myself about someone (was STORY-01)', async () => {
      const body = `We went out at five with ${tok('Dad', dad)}.\nWe caught nothing.`;
      const id = await ada.api.createStory({ tellerProfileId: ada.selfId, title: '  Fishing at the lake ', body: `  ${body}  `, occurred: { from: { year: 2003, month: 7, day: 12 } } });
      const story = await ada.api.getStory(id);
      expect(story).toMatchObject({
        id,
        title: 'Fishing at the lake',
        body,
        occurred: { from: { year: 2003, month: 7, day: 12 } },
        tellerProfileId: ada.selfId,
        versionCount: 1,
        isDeleted: false,
        canPurge: false,
        createdByMe: true,
        createdByName: 'Ada',
        lastEditedByMe: true,
        lastEditorName: 'Ada',
      });
      expect(story.currentVersionId).toBeTruthy();
      expect(story.people).toEqual([
        { id: ada.selfId, displayName: 'Ada Tester', isTeller: true, isSelf: true, canOpen: true },
        { id: dad, displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true },
      ]);
    });

    it("US-COMPOSE-03: I write down a story in someone else's voice (was STORY-02)", async () => {
      const id = await ada.api.createStory(draft(dad, `${tok('my girl', ada.selfId)} was three when the river came up.`, { title: 'The flood' }));
      const story = await ada.api.getStory(id);
      expect(story).toMatchObject({ tellerProfileId: dad, createdByMe: true, createdByName: 'Ada' });
      expect(story.people.map((p) => [p.id, p.isTeller])).toEqual([
        [dad, true],
        [ada.selfId, false],
      ]);
    });

    it('US-COMPOSE-04: a title is optional but the story needs words, within limits (was STORY-03)', async () => {
      const dadTok = tok('Dad', dad); // reads as "Dad": 3 characters of story text
      const untitled = await ada.api.createStory(draft(ada.selfId, `${dadTok} snored.`));
      expect((await ada.api.getStory(untitled)).title).toBe('');

      expect(await kind(ada.api.createStory(draft(ada.selfId, '')))).toBe('invalid');
      expect(await kind(ada.api.createStory(draft(ada.selfId, '   ')))).toBe('invalid');
      expect(await kind(ada.api.createStory(draft(ada.selfId, `${dadTok} sang.`, { title: 'T'.repeat(121) })))).toBe('invalid');
      expect(await kind(ada.api.createStory(draft(ada.selfId, `${dadTok} sang.`, { title: 'T'.repeat(120) })))).toBe('ok');
      // The limit counts what a reader sees, not the mention markup.
      expect(await kind(ada.api.createStory(draft(ada.selfId, dadTok + 'x'.repeat(19998))))).toBe('invalid');
      expect(await kind(ada.api.createStory(draft(ada.selfId, dadTok + 'x'.repeat(19997))))).toBe('ok');
    });

    it('US-COMPOSE-03: I can only tell a story as someone I own or manage (was STORY-04)', async () => {
      const before = await visibleTitles(ada.api);
      const hidden = await refusal(ada.api.createStory(draft(hale.selfId, `${tok('Dad', dad)} met him once.`)));
      expect(hidden?.kind).toBe('forbidden');
      expect(await refusal(ada.api.createStory(draft(nobody(), `${tok('Dad', dad)} met him once.`)))).toEqual(hidden);
      expect(await visibleTitles(ada.api)).toEqual(before);
    });
  });

  describe('mentions', () => {
    it('US-COMPOSE-02: a story must mention at least one person other than its teller (was MENTION-01)', async () => {
      const refused = { kind: 'invalid', message: MENTION_RULE };
      expect(await refusal(ada.api.createStory(draft(ada.selfId, 'Nobody else was there.')))).toEqual(refused);
      expect(await refusal(ada.api.createStory(draft(ada.selfId, `${tok('I', ada.selfId)} went alone.`)))).toEqual(refused);
      expect(await refusal(ada.api.createStory(draft(dad, `${tok('Dad', dad)} talked to himself.`)))).toEqual(refused);
      expect(await kind(ada.api.createStory(draft(ada.selfId, `${tok('I', ada.selfId)} went with ${tok('Dad', dad)}.`)))).toBe('ok');
    });

    it('US-MENTION-02: I can only mention people I own or manage, and a refusal reveals nothing (was MENTION-02)', async () => {
      const before = await visibleTitles(ada.api);
      const hidden = await refusal(ada.api.createStory(draft(ada.selfId, `${tok('Hale', hale.selfId)} waved.`)));
      expect(hidden?.kind).toBe('forbidden');
      expect(await refusal(ada.api.createStory(draft(ada.selfId, `${tok('Ghost', nobody())} waved.`)))).toEqual(hidden);
      // One allowed mention does not excuse another.
      expect(await kind(ada.api.createStory(draft(ada.selfId, `${tok('Dad', dad)} and ${tok('Hale', hale.selfId)} waved.`)))).toBe('forbidden');
      expect(await visibleTitles(ada.api)).toEqual(before);
    });

    it('US-MENTION-01: a story can mention several people; repeats count once (was MENTION-03)', async () => {
      const id = await ada.api.createStory(
        draft(ada.selfId, `${tok('Dad', dad)} drove, ${tok('Gran', gran)} navigated, and ${tok('Dad', dad)} ignored her.`),
      );
      const people = (await ada.api.getStory(id)).people;
      expect(people).toHaveLength(3);
      expect(people.map((p) => p.id).sort()).toEqual([ada.selfId, dad, gran].sort());
      expect(people.filter((p) => p.isTeller).map((p) => p.id)).toEqual([ada.selfId]);
    });

    // What Write sends when someone is chosen and the words never name them (W 1.4).
    it("US-A11Y-05: a story with no name in it, saved with someone chosen, reads 'About Dad.' and is on Dad's page", async () => {
      const body = composeBody('He whistled all the way home.', [], [{ profileId: dad, display: 'Dad', names: ['Dad', 'Walter Marsh'], mine: 'Dad' }]);
      expect(body).toBe(`He whistled all the way home.\n\nAbout ${tok('Dad', dad)}.`);
      const id = await ada.api.createStory(draft(ada.selfId, body));
      expect((await ada.api.getStory(id)).people.map((p) => p.id).sort()).toEqual([ada.selfId, dad].sort());
      expect((await ada.api.listStories({ profileId: dad, sort: 'created', direction: 'desc' })).items.map((s) => s.id)).toContain(id);
    });

    it('US-MENTION-01: text that only looks like a mention is just text (was MENTION-04)', async () => {
      const refused = { kind: 'invalid', message: MENTION_RULE };
      expect(await refusal(ada.api.createStory(draft(ada.selfId, '@Dad and @[Dad](p:not-an-id) and @[Dad](p:1234)')))).toEqual(refused);
      const id = await ada.api.createStory(draft(ada.selfId, `@Gran rang ${tok('Dad', dad)} about @[nobody](p:1234).`));
      expect((await ada.api.getStory(id)).people.map((p) => p.id).sort()).toEqual([ada.selfId, dad].sort());
    });

    it('US-A11Y-09: refusals arrive as plain sentences a person can act on (was A11Y-01)', async () => {
      const samples = [
        ada.api.createStory(draft(ada.selfId, '')),
        ada.api.createStory(draft(ada.selfId, `${tok('Dad', dad)}`, { occurred: { from: { year: 2001, month: 2, day: 29 } } })),
        ada.api.createProfile({ name: '' }),
        ada.api.getStory(nobody()),
        ada.api.getProfile(nobody()),
      ];
      const messages = (await Promise.all(samples.map(refusal))).map((r) => r?.message ?? '');
      expect(messages).toEqual(['Write the story.', 'The date has an invalid day.', 'Add a name.', "This story isn't available.", "This person isn't available."]);
    });
  });

  describe('when it happened', () => {
    const about = () => `${tok('Dad', dad)} remembers.`;
    const save = (occurred: OccurredDate) => ada.api.createStory({ ...draft(ada.selfId, about()), occurred });
    const saved = async (occurred: OccurredDate) => (await ada.api.getStory(await save(occurred))).occurred;

    it('US-DATE-01: a date can be exact to the day, the month or just the year (was DATE-01)', async () => {
      for (const occurred of [{ from: { year: 1998, month: 3, day: 14 } }, { from: { year: 1998, month: 3 } }, { from: { year: 1998 } }]) {
        expect(await saved(occurred)).toEqual(occurred);
      }
      expect(await saved({ from: { year: 2004, month: 2, day: 29 } })).toEqual({ from: { year: 2004, month: 2, day: 29 } });
    });

    it('US-DATE-01: a date can be a decade, and can be marked "around" (was DATE-02)', async () => {
      expect(await saved({ from: { year: 1967 }, decade: true })).toEqual({ from: { year: 1967 }, decade: true });
      expect(await saved({ from: { year: 1954, month: 6 }, circa: true })).toEqual({ from: { year: 1954, month: 6 }, circa: true });
    });

    it('US-DATE-02: a date can be a range, which cannot end before it starts (was DATE-03)', async () => {
      const summer = { from: { year: 1975, month: 6 }, to: { year: 1975, month: 8, day: 31 } };
      expect(await saved(summer)).toEqual(summer);
      expect(await kind(save({ from: { year: 1975 }, to: { year: 1975 } }))).toBe('ok');
      expect(await kind(save({ from: { year: 1975, month: 6 }, to: { year: 1975, month: 5 } }))).toBe('invalid');
      expect(await kind(save({ from: { year: 1975 }, to: { year: 1974 } }))).toBe('invalid');
      expect(await kind(save({ from: { year: 1975 }, to: { year: 1976, day: 3 } }))).toBe('invalid');
    });

    it('US-DATE-03: dates that cannot exist are refused (was DATE-04)', async () => {
      // No date at all (null) is allowed: see US-DATE-05 below (TAP-02).
      const impossible: unknown[] = [
        {},
        { from: {} },
        { from: { month: 7 } },
        { from: { year: '2003' } },
        { from: { year: 999 } },
        { from: { year: 2003, month: 0 } },
        { from: { year: 2003, month: 13 } },
        { from: { year: 2003, day: 5 } },
        { from: { year: 2003, month: 2, day: 30 } },
        { from: { year: 2001, month: 2, day: 29 } },
        { from: { year: 2003, month: 4, day: 31 } },
        { from: { year: 2003, hour: 5 } },
        { from: { year: 2003 }, mood: 'sunny' },
      ];
      for (const occurred of impossible) {
        expect([JSON.stringify(occurred), await kind(save(occurred as OccurredDate))]).toEqual([JSON.stringify(occurred), 'invalid']);
      }
    });

    it("US-DATE-03: a story can't happen in the future (was DATE-05)", async () => {
      const thisYear = new Date().getUTCFullYear();
      expect(await refusal(save({ from: { year: thisYear + 1 } }))).toEqual({ kind: 'invalid', message: "A story can't happen in the future." });
      expect(await kind(save({ from: { year: thisYear + 1, month: 1, day: 1 } }))).toBe('invalid');
      // Yesterday (UTC) is safely in the past whatever the server's clock zone.
      const y = new Date(Date.now() - 36 * 3600 * 1000);
      expect(await kind(save({ from: { year: y.getUTCFullYear(), month: y.getUTCMonth() + 1, day: y.getUTCDate() } }))).toBe('ok');
      expect(await kind(save({ from: { year: thisYear } }))).toBe('ok');
    });

    it('US-COMPOSE-04: a name or story made only of line breaks and tabs counts as empty (was STORY-07)', async () => {
      expect(await refusal(ada.api.createProfile({ name: '\n\n\t' }))).toEqual({ kind: 'invalid', message: 'Add a name.' });
      expect(await refusal(ada.api.createStory(draft(ada.selfId, '\n \n\t')))).toEqual({ kind: 'invalid', message: 'Write the story.' });
      // Surrounding line breaks are trimmed from what is stored.
      const id = await ada.api.createStory(draft(ada.selfId, `\n\n${tok('Dad', dad)} laughed.\n\n`, { title: '\nLaugh\n' }));
      expect(await ada.api.getStory(id)).toMatchObject({ title: 'Laugh', body: `${tok('Dad', dad)} laughed.` });
    });
    it('US-DATE-02: a range cannot end in the future (was DATE-06)', async () => {
      const body = `${tok('Dad', dad)} built the shed.`;
      expect(await refusal(ada.api.createStory(draft(ada.selfId, body, { occurred: { from: { year: 2001 }, to: { year: 2999 } } })))).toEqual({
        kind: 'invalid',
        message: "A story can't end in the future.",
      });
    });

    it('US-DATE-03: fractional years, months and days are refused as "invalid" (was DATE-07)', async () => {
      const body = `${tok('Dad', dad)} built the shed.`;
      for (const from of [{ year: 2001.5 }, { year: 2001, month: 1.5 }, { year: 2001, month: 2, day: 3.25 }]) {
        expect(await kind(ada.api.createStory(draft(ada.selfId, body, { occurred: { from } })))).toBe('invalid');
      }
    });
    it('US-DATE-05 (TAP-02): a story can be saved with no date, and reads back with none (was DATE-08)', async () => {
      const id = await ada.api.createStory({ ...draft(ada.selfId, about()), occurred: null });
      expect((await ada.api.getStory(id)).occurred).toBeNull();
    });
  });

  describe('seen by someone else', () => {
    let storyId: string;
    const body = () => `${tok('Pops', dad)} burned the pancakes.`;

    beforeAll(async () => {
      storyId = await ada.api.createStory(draft(ada.selfId, body(), { title: 'Pancakes' }));
      await addHelper(ada, dad, hale);
    });

    it('US-MENTION-03: the words stay as written, while each reader sees people by the name they use (was MENTION-05)', async () => {
      const mine = await ada.api.getStory(storyId);
      const theirs = await hale.api.getStory(storyId);
      expect(mine.body).toBe(body());
      expect(theirs.body).toBe(body());
      expect(mine.people.find((p) => p.id === dad)?.displayName).toBe('Dad');
      expect(theirs.people.find((p) => p.id === dad)?.displayName).toBe('Walter Marsh');
      await hale.api.setLabel(dad, 'Walt');
      expect((await hale.api.getStory(storyId)).people.find((p) => p.id === dad)?.displayName).toBe('Walt');
      expect((await ada.api.getStory(storyId)).people.find((p) => p.id === dad)?.displayName).toBe('Dad');
    });

    it('US-VERSION-06: a story shows who wrote it down and who last changed it, relative to the reader (was STORY-05)', async () => {
      await hale.api.editStory(storyId, draft(ada.selfId, `${body()} Twice.`, { title: 'Pancakes' }));
      expect(await ada.api.getStory(storyId)).toMatchObject({ createdByMe: true, createdByName: 'Ada', lastEditedByMe: false, lastEditorName: 'Hale' });
      expect(await hale.api.getStory(storyId)).toMatchObject({ createdByMe: false, createdByName: 'Ada', lastEditedByMe: true, lastEditorName: 'Hale' });
    });

    it('US-CONNECT-06: a reader sees everyone in the story, but can only open the people they own or manage (was STORY-06)', async () => {
      const people = (await hale.api.getStory(storyId)).people;
      expect(people).toEqual([
        // Hale has no nickname for Ada, so he sees her real name.
        { id: ada.selfId, displayName: 'Ada Tester', isTeller: true, isSelf: false, canOpen: false },
        { id: dad, displayName: 'Walt', isTeller: false, isSelf: false, canOpen: true },
      ]);
      expect(await kind(hale.api.getProfile(ada.selfId))).toBe('not_found');
    });
  });
});

/**
 * ACT-04 / US-MEMORY-01, US-MEMORY-04: "Add your memory". The rule implemented:
 * anyone who can read a story may add a memory to it; the memory is seen by the
 * original story's people (and whoever tells it) only, not by someone the
 * original was merely shared with as a reader; and it is never shared further.
 */
describe('US-MEMORY: adding your memory to a story', () => {
  let priya: User;
  let june: User;
  let dev: User;
  let sam: User;
  let grandpa: string;
  let original: string;
  let memory: string;

  beforeAll(async () => {
    priya = await signUp('Priya', 'memories');
    june = await signUp('June', 'memories');
    dev = await signUp('Dev', 'memories');
    sam = await signUp('Sam', 'memories');
    grandpa = await priya.api.createProfile({ name: 'Ray Rivera', label: 'Grandpa' });
    // June helps look after Grandpa, so she is one of the story's people.
    await addHelper(priya, grandpa, june);
    original = await priya.api.createStory(draft(priya.selfId, `${tok('Grandpa', grandpa)} built the porch swing.`, { title: 'Porch swing' }));
    // Dev and Sam can only read it.
    await priya.api.shareStory(original, dev.email);
    await priya.api.shareStory(original, sam.email);
  });

  it("US-MEMORY-01: a reader adds a memory, and the original's people see it under the story", async () => {
    memory = await dev.api.createStory({ ...draft(dev.selfId, 'I sat on it every summer.'), replyTo: original });
    for (const u of [priya, june, dev]) {
      expect((await u.api.listMemories(original)).map((m) => m.id)).toEqual([memory]);
      expect(await kind(u.api.getStory(memory))).toBe('ok');
    }
  });

  it("US-MEMORY-04: a memory's people are the original's people plus its teller, whatever it mentions", async () => {
    const want = (await priya.api.getStory(original)).people.map((p) => p.id);
    const got = (await priya.api.getStory(memory)).people.map((p) => p.id);
    expect(new Set(got)).toEqual(new Set([...want, dev.selfId]));
  });

  it('US-MEMORY-04: someone the original was only shared with as a reader, and who is not in its people, does not see the memory', async () => {
    expect(await sam.api.listMemories(original)).toEqual([]);
    expect(await kind(sam.api.getStory(memory))).toBe('not_found');
    expect(await visibleTitles(sam.api)).toEqual(['Porch swing']);
  });

  it('US-MEMORY-04: a memory is never shared further', async () => {
    expect(await refusal(dev.api.shareStory(memory, sam.email))).toEqual({
      kind: 'invalid',
      message: "A memory stays with the people in the story it was added to, so it can't be shared further.",
    });
    expect(await kind(sam.api.getStory(memory))).toBe('not_found');
  });

  // access/F3, ux/F1 (decision review 2026-12-12): a memory says it is one, and no link is made for it.
  it('US-MEMORY-04: a memory is not offered for sharing and no invite link is made for it', async () => {
    const got = await dev.api.getStory(memory);
    expect(got.isMemory).toBe(true);
    expect(got.replyTo).toBe(original);
    expect(got.canShare).toBe(false);
    expect(await refusal(dev.api.createStoryInvite(memory))).toEqual({
      kind: 'invalid',
      message: "A memory can't be shared further.",
    });
  });

  // ux/F5 (decision review 2026-12-12): answering a memory answers the original.
  it('US-MEMORY-01: a memory added to a memory is attached to the original', async () => {
    const again = await june.api.createStory({ ...draft(june.selfId, 'Grandpa let us paint it blue.'), replyTo: memory });
    const got = await june.api.getStory(again);
    expect(got.isMemory).toBe(true);
    expect(got.replyTo).toBe(original);
    expect((await priya.api.listMemories(original)).map((m) => m.id)).toEqual([memory, again]);
    expect(await priya.api.listMemories(memory)).toEqual([]);
  });

  it("US-MEMORY-01: someone who can't read a story can't add to it, and learns nothing about it", async () => {
    const stranger = await signUp('Walter', 'memories');
    const ghost = await refusal(stranger.api.createStory({ ...draft(stranger.selfId, 'I was there.'), replyTo: nobody() }));
    const real = await refusal(stranger.api.createStory({ ...draft(stranger.selfId, 'I was there.'), replyTo: original }));
    expect(real).toEqual(ghost);
    expect(real?.kind).toBe('not_found');
  });

  // FN-R4-03, FN-R4-04 (owner decision 2026-12-13): only a memory's writer changes
  // it, and can always erase it; everyone else in the original keeps "Keep off my page".
  it("US-MEMORY-01: someone in the original can't rewrite, delete or restore another person's memory; its writer can", async () => {
    const mine = await dev.api.createStory({ ...draft(dev.selfId, 'I painted the chains.'), replyTo: original });
    const notYours = { kind: 'forbidden', message: 'Only whoever told this memory can change it.' };
    expect(await refusal(priya.api.editStory(mine, draft(dev.selfId, 'Dev never painted anything.')))).toEqual(notYours);
    expect(await refusal(priya.api.deleteStory(mine))).toEqual(notYours);
    const v1 = (await dev.api.storyHistory(mine)).find((v) => v.number === 1)!;
    await dev.api.editStory(mine, draft(dev.selfId, 'I painted the chains green.'));
    expect(await refusal(priya.api.restoreVersion(mine, v1.id))).toEqual(notYours);
    expect((await dev.api.getStory(mine)).body).toBe('I painted the chains green.');

    await dev.api.restoreVersion(mine, v1.id);
    // The others read it as it is now, not how it was (SEC-5).
    expect((await dev.api.storyHistory(mine)).map((v) => v.number)).toEqual([3, 2, 1]);
    expect((await priya.api.storyHistory(mine)).map((v) => [v.number, v.restoredFromNumber])).toEqual([[3, null]]);
    await dev.api.deleteStory(mine);
    expect(await refusal(priya.api.purgeStory(mine))).toEqual(notYours);
    expect((await priya.api.getStory(mine)).canPurge).toBe(false);
    // What the app decides from the server's answer: Dev is offered Restore, History and Delete permanently, Priya isn't.
    expect(canChangeStory(await dev.api.getStory(mine))).toBe(true);
    expect(canChangeStory(await priya.api.getStory(mine))).toBe(false);
    // The original has three people, but the memory is only Dev's: he can erase it.
    expect(await dev.api.getStory(mine)).toMatchObject({ canPurge: true, purgeBlocked: null, purgeWaits: false });
    expect(await kind(dev.api.purgeStory(mine))).toBe('ok');
    expect(await kind(dev.api.getStory(mine))).toBe('not_found');
  });
});

// ACT-10 (decision B3, 2026-12-12): accepting an invite link connects two
// accounts, and then each can mention the other's own page in a story.
describe('MENTION: people you are connected with', () => {
  let alex: User;
  let priya: User;
  let dev: User;
  let kite: string;

  beforeAll(async () => {
    alex = await signUp('Alex', 'connections');
    priya = await signUp('Priya', 'connections');
    dev = await signUp('Dev', 'connections');
    const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });
    kite = await alex.api.createStory(draft(alex.selfId, `${tok('Dad', dad)} built a kite.`, { title: 'The kite' }));
  });

  it('US-CONNECT-01: Alex invites Priya, she accepts, Alex mentions her and she reads it as one of its people', async () => {
    const before = await refusal(alex.api.createStory(draft(alex.selfId, `${tok('Priya', priya.selfId)} swam across.`)));
    expect(before?.message).toBe("You've mentioned someone you don't have access to.");

    await priya.api.acceptStoryInvite(await alex.api.createStoryInvite(kite));

    const lake = await alex.api.createStory(draft(alex.selfId, `${tok('Priya', priya.selfId)} swam across.`, { title: 'The lake' }));
    const got = await priya.api.getStory(lake);
    expect(got.access).toBe('coowner');
    expect(got.people.find((p) => p.id === priya.selfId)).toMatchObject({ isSelf: true, isTeller: false });
    expect(await visibleTitles(priya.api)).toContain('The lake');
  });

  it('US-CONNECT-01: a connection is never the teller, and a stranger still gets the same neutral refusal', async () => {
    expect(await kind(alex.api.createStory(draft(priya.selfId, `${tok('Alex', alex.selfId)} ran with it.`)))).not.toBe('ok');
    const stranger = await refusal(alex.api.createStory(draft(alex.selfId, `${tok('Dev', dev.selfId)} fished.`)));
    const madeUp = await refusal(alex.api.createStory(draft(alex.selfId, `${tok('Nobody', nobody())} fished.`)));
    expect(stranger).toEqual(madeUp);
  });

  // MC-1: a mentioned connection may edit the words, never take over the teller (and with it sharing).
  it("US-CONNECT-01: a mentioned connection can't make themselves the teller, by editing or restoring", async () => {
    const dad = await alex.api.createProfile({ name: 'Walter Rivera', label: 'Dad' });
    const body = `${tok('Priya', priya.selfId)} and ${tok('Dad', dad)} raced to the dock.`;
    const race = await alex.api.createStory(draft(alex.selfId, body, { title: 'The race' }));
    const takeOver = { kind: 'forbidden', message: 'Only whoever tells this story, or someone who looks after them, can change who tells it.' };
    expect(await refusal(priya.api.editStory(race, draft(priya.selfId, body, { title: 'The race' })))).toEqual(takeOver);

    // Alex retells it in Dad's words; restoring Alex's version would change the teller from outside Dad's side.
    const v1 = (await alex.api.storyHistory(race)).find((v) => v.number === 1)!;
    await alex.api.editStory(race, draft(dad, `${tok('Priya', priya.selfId)} and ${tok('my boy', alex.selfId)} raced to the dock.`, { title: 'The race' }));
    expect(await refusal(priya.api.restoreVersion(race, v1.id))).toEqual(takeOver);

    const got = await alex.api.getStory(race);
    expect(got.tellerProfileId).toBe(dad);
    expect(got.canShare).toBe(true);
    expect((await priya.api.getStory(race)).canShare).toBe(false);
    // The teller's side still can.
    expect(await kind(alex.api.restoreVersion(race, v1.id))).toBe('ok');
  });
});
