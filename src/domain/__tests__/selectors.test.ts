import { buildDemoState, DEMO_ACCOUNTS } from '../seed';
import { latestContent } from '../policy';
import {
  accessibleProfiles,
  displayName,
  searchProfiles,
  sortStories,
  storiesBetween,
  storiesForProfile,
  visibleStories,
} from '../selectors';

const { alex, sam } = DEMO_ACCOUNTS;

describe('selectors on demo data', () => {
  const state = buildDemoState();
  const byName = (name: string) => state.profiles.find((p) => p.name === name)!.id;
  const titles = (stories: ReturnType<typeof visibleStories>) => stories.map((s) => latestContent(s)!.title);

  it('seed obeys invariants', () => {
    expect(state.stories).toHaveLength(5);
    for (const s of state.stories) expect(latestContent(s)!.mentionedProfileIds.length).toBeGreaterThan(0);
  });

  it('each account sees only stories it has access to', () => {
    expect(visibleStories(state, alex)).toHaveLength(5);
    // Sam manages Dad and owns Sam; Grandma/Ray stories are reachable via Dad the teller.
    expect(visibleStories(state, sam)).toHaveLength(5);
    expect(visibleStories(state, 'acc_nobody')).toHaveLength(0);
  });

  it('labels belong to the viewer', () => {
    expect(displayName(state, alex, byName('June Rivera'))).toBe('Grandma');
    expect(displayName(state, sam, byName('June Rivera'))).toBe('June Rivera');
  });

  it('sorts by occurred and created', () => {
    const all = visibleStories(state, alex);
    expect(titles(sortStories(all, 'occurred', 'asc'))[0]).toBe('Saturday mornings in the kitchen');
    expect(titles(sortStories(all, 'occurred', 'desc'))[0]).toBe('Fishing at the lake');
    expect(titles(sortStories(all, 'created', 'desc'))[0]).toBe("Dad's experimental pancakes");
  });

  it('finds stories between me and a relationship', () => {
    const between = storiesBetween(state, alex, byName('Alex Rivera'), byName('Walter Rivera'));
    expect(titles(between).sort()).toEqual(['Fishing at the lake', 'No more training wheels']);
    expect(storiesForProfile(state, alex, byName('June Rivera'))).toHaveLength(2);
  });

  it('splits owned vs managed and searches by label', () => {
    const { owned, managed } = accessibleProfiles(state, sam);
    expect(owned.map((p) => p.name)).toEqual(['Sam Rivera']);
    expect(managed.map((p) => p.name)).toEqual(['Walter Rivera']);
    expect(searchProfiles(state, alex, 'grand').map((p) => p.name)).toEqual(['June Rivera']);
  });
});
