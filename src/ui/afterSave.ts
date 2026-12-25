import { QueryClientContext } from '@tanstack/react-query';
import { useCallback, useContext } from 'react';

import { useMeOrThrow } from '@/auth/SessionProvider';
import { isQuestionId } from '@/domain/questions';
import { questionAnswered } from '@/domain/returning';

import { changeReturning } from './returning';

/** What was just saved: everyone in it but me, its teller too, and the key of the question it was begun from. */
export type SavedStory = { about: string[]; prompt?: string };

/** Called once after a new story is saved. If it began from one of Home's questions, that one is answered (US-PROMPT-02). */
export function useAfterSave(): (saved: SavedStory) => void {
  // Not useQueryClient: saving a story never depends on this, so neither does Write on its own.
  const client = useContext(QueryClientContext);
  const { id } = useMeOrThrow();
  return useCallback(
    ({ about, prompt }) => {
      if (client && isQuestionId(prompt)) void changeReturning(client, id, (state) => questionAnswered(state, about, prompt));
    },
    [client, id],
  );
}
