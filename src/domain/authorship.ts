import type { Story } from '@/api/contract';

/**
 * Only a memory's writer (its teller's side) may edit, delete or restore it
 * (owner decision 2026-12-13, FN-R4-03); everyone else in the original keeps
 * "Keep off my page". The server refuses the same (app.lock_story);
 * this only hides controls that would be refused.
 */
export function canChangeStory(story: Pick<Story, 'access' | 'isMemory' | 'people'>): boolean {
  if (story.access === 'reader') return false;
  return !story.isMemory || story.people.some((p) => p.isTeller && p.canOpen);
}

export const notTheWriter = 'Only whoever told this memory can change it.';
