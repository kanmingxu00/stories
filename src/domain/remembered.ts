import type { ProfileSummary } from '@/api/contract';

/** The identity line for a remembered person, or null for everyone else. */
export function rememberedLine(profile: Pick<ProfileSummary, 'isRemembered' | 'passedYear'>): string | null {
  if (!profile.isRemembered) return null;
  return profile.passedYear ? `Remembered · passed away in ${profile.passedYear}` : 'Remembered';
}
