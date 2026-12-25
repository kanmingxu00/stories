/** What was just saved: who it was chosen to be about, and the starter question's key. */
export type SavedStory = { about: string[]; prompt?: string };

/** Called once after a new story is saved. Does nothing yet; the weekly question fills it in. */
export function useAfterSave(): (saved: SavedStory) => void {
  return doNothing;
}

const doNothing = () => {};
