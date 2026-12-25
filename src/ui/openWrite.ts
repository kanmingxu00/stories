import { router } from 'expo-router';
import { navigationRef } from 'expo-router/build/global-state/navigationRef';

/** The part of the navigation state read here. */
type NavState = { index?: number; routes: readonly { name: string; state?: NavState }[] };

/** How many screens sit above the nearest set of tabs; 0 when that is where we are, or when there are no tabs yet. */
function screensAboveTabs(): number {
  let level: NavState | undefined = navigationRef.current?.getRootState();
  while (level) {
    const at = level.index ?? level.routes.length - 1;
    // Not the screens after the current one: those are only loaded ahead.
    const tabs = level.routes.slice(0, at + 1).map((r) => r.name).lastIndexOf('(tabs)');
    if (tabs >= 0) return at - tabs;
    // The router wraps the app's own screens in one of its own.
    level = level.routes[at]?.state;
  }
  return 0;
}

/**
 * The one way into Write from anywhere (REL-1). A person or story page sits
 * above the tabs, and pushing /create from there would open a second set of
 * tabs with a second, empty Write: the story being typed would seem gone. So
 * this returns to the nearest tabs first, and never past them: closing a set
 * of tabs would take the story being typed in it along. An app opened on a
 * link can have a page below the tabs, or no tabs at all, so "back to the
 * first screen" (dismissAll) is not the same thing.
 */
export function openWrite({ about, teller, prompt }: { about?: string; teller?: string; prompt?: string } = {}) {
  const above = screensAboveTabs();
  if (above > 0) router.dismiss(above);
  const params = { ...(about ? { about } : {}), ...(teller ? { teller } : {}), ...(prompt ? { prompt } : {}) };
  if (Object.keys(params).length) router.push({ pathname: '/create', params });
  else router.push('/create');
}

/** Someone just added: their page and what the writer typed for them. */
export type AddedPerson = { id: string; name: string; label: string | null };

/**
 * Someone just added with "Add a person". Write then puts them into the story
 * being typed instead of asking about starting a new one (NEW-1). Kept in app
 * memory, never in the link, so a crafted stories:// link can't put anyone in.
 * With their name, because the list of people may not have them yet.
 */
let added: AddedPerson | null = null;

export function writeAboutAdded(person: AddedPerson) {
  added = person;
  openWrite({ about: person.id });
}

/** The person just added, if it is this one; once. */
export function takeAdded(id: string | undefined): AddedPerson | null {
  const person = id !== undefined && added?.id === id ? added : null;
  added = null;
  return person;
}
