import type { ProfileSummary } from '@/api/contract';

/**
 * Said before "That's me" when my own page has a photo (US-SELF-04). The page
 * I have now is erased with its photo, or, if I told memories with it, stays
 * apart with it (app.finish_adoption); the app can't tell which. Null when
 * there is none to lose.
 */
export function photoLeftBehind(profiles: ProfileSummary[] | undefined): string | null {
  if (!profiles?.some((p) => p.isSelf && p.face)) return null;
  return "the photo on your page now won't move to this one and may be erased. You can choose a photo again once this page is yours.";
}
