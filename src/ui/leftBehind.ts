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

/**
 * The same for the note on my page. It moves to a page that has none, where
 * its helpers can read it (app.finish_adoption). `taken`: whether this one has
 * a note; undefined when I can't be told.
 */
export function noteLeftBehind(profiles: ProfileSummary[] | undefined, taken?: boolean): string | null {
  if (!profiles?.some((p) => p.isSelf && p.bio?.trim())) return null;
  if (taken === false) return 'the note on your page now moves to this one. Whoever helps look after it can read it.';
  const lost = "the note on your page now won't move to it and may be erased. Copy it first if you want to keep it.";
  return taken ? `this page has a note already, so ${lost}` : `the note on your page now moves to this one. If this page has a note already, yours won't and may be erased, so copy it first.`;
}
