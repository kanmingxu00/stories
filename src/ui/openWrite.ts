import { router } from 'expo-router';

/**
 * The one way into Write from anywhere (REL-1). A person or story page sits
 * above the tabs, and pushing /create from there would open a second set of
 * tabs with a second, empty Write: the story being typed would seem gone. So
 * this returns to the existing tabs first.
 */
export function openWrite({ about, teller, prompt }: { about?: string; teller?: string; prompt?: string } = {}) {
  if (router.canDismiss()) router.dismissAll();
  const params = { ...(about ? { about } : {}), ...(teller ? { teller } : {}), ...(prompt ? { prompt } : {}) };
  if (Object.keys(params).length) router.push({ pathname: '/create', params });
  else router.push('/create');
}

/**
 * Someone just added with "Add a person". Write then puts them into the story
 * being typed instead of asking about starting a new one (NEW-1). Kept in app
 * memory, never in the link, so a crafted stories:// link can't put anyone in.
 */
let added: string | null = null;

export function writeAboutAdded(id: string) {
  added = id;
  openWrite({ about: id });
}

/** Whether this person was just added; true once. */
export function takeAdded(id: string | undefined): boolean {
  const is = id !== undefined && added === id;
  added = null;
  return is;
}
