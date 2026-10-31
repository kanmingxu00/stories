import { createProfile, createStory, editStory, grantManager, setLabel, type Ctx, type Result } from './commands';
import type { State } from './types';

/**
 * Fictional demo family. No real people. Built through the same commands the
 * app uses so seed data obeys every invariant.
 */

export const SCHEMA_VERSION = 1;

export const DEMO_ACCOUNTS = {
  alex: 'acc_alex',
  sam: 'acc_sam',
} as const;

export function emptyState(): State {
  return { schemaVersion: SCHEMA_VERSION, accounts: [], profiles: [], grants: [], labels: [], stories: [], audit: [] };
}

function must<T>(r: Result<T>): { state: State; value: T } {
  if (!r.ok) throw new Error(`Seed failed: ${r.reason}`);
  return r;
}

const m = (display: string, id: string) => `@[${display}](p:${id})`;

export function buildDemoState(): State {
  let clock = Date.parse('2026-10-01T15:00:00.000Z');
  let n = 0;
  const ctx: Ctx = {
    now: () => new Date((clock += 60_000)).toISOString(),
    newId: (prefix) => `${prefix}_demo${++n}`,
  };
  const { alex, sam } = DEMO_ACCOUNTS;
  let state: State = {
    ...emptyState(),
    accounts: [
      { id: alex, displayName: 'Alex', selfProfileId: null },
      { id: sam, displayName: 'Sam', selfProfileId: null },
    ],
  };
  const profile = (actor: string, name: string, label?: string, bio?: string) => {
    const r = must(createProfile(state, ctx, actor, { name, label, bio }));
    state = r.state;
    return r.value;
  };

  const alexP = profile(alex, 'Alex Rivera');
  const samP = profile(sam, 'Sam Rivera');
  state = {
    ...state,
    accounts: state.accounts.map((a) =>
      a.id === alex ? { ...a, selfProfileId: alexP } : { ...a, selfProfileId: samP },
    ),
  };
  const walter = profile(alex, 'Walter Rivera', 'Dad', 'Grew up by the river. Tells the best stories at dinner.');
  const june = profile(alex, 'June Rivera', 'Grandma', "Dad's mother.");
  const ray = profile(alex, 'Ray Rivera', 'Uncle Ray', "Dad's younger brother.");

  // Sam helps manage Dad's profile; Alex remains the owner.
  state = must(grantManager(state, ctx, alex, walter, sam)).state;
  state = must(setLabel(state, sam, walter, 'Dad')).state;

  const story = (actor: string, draft: Parameters<typeof createStory>[3]) => {
    const r = must(createStory(state, ctx, actor, draft));
    state = r.state;
    return r.value;
  };

  story(alex, {
    tellerProfileId: walter,
    title: 'Saturday mornings in the kitchen',
    body: `Every Saturday ${m('Mom', june)} made biscuits before anyone was awake. I would sneak in and she'd pretend not to see me take the first one.`,
    occurred: { from: { year: 1962 }, circa: true },
  });
  story(alex, {
    tellerProfileId: walter,
    title: 'The spring the river came up',
    body: `The water reached the second porch step. ${m('Ray', ray)} and I floated a washtub down the street while ${m('Mom', june)} shouted at us from the window.`,
    occurred: { from: { year: 1964, month: 4 } },
  });
  story(alex, {
    tellerProfileId: alexP,
    title: 'No more training wheels',
    body: `${m('Dad', walter)} ran behind my bike for what felt like a mile, then let go without telling me. I didn't notice until I turned around.`,
    occurred: { from: { year: 1998, month: 6 } },
  });
  const fishing = story(alex, {
    tellerProfileId: alexP,
    title: 'Fishing at the lake',
    body: `${m('Dad', walter)} woke me at five to go fishing. We caught nothing.`,
    occurred: { from: { year: 2003, month: 7, day: 12 } },
  });
  state = must(
    editStory(state, ctx, alex, fishing, {
      tellerProfileId: alexP,
      title: 'Fishing at the lake',
      body: `${m('Dad', walter)} woke me at five to go fishing. We caught nothing, and he said it was the best morning of his summer.`,
      occurred: { from: { year: 2003, month: 7, day: 12 } },
    }),
  ).state;
  story(sam, {
    tellerProfileId: samP,
    title: "Dad's experimental pancakes",
    body: `${m('Dad', walter)} insisted pancakes improve with cinnamon, pepper and leftover coffee. I ate four to be polite.`,
    occurred: { from: { year: 1990 }, decade: true },
  });

  return state;
}
