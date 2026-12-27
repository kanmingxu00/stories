/**
 * Questions to ask someone, or to ask about them (US-PROMPT-01 to -05).
 *
 * `about` reads naturally whether the person is living or has died: marking
 * someone as remembered is optional, so the app often doesn't know. `ask` is
 * only for a message to the person themselves. Neither uses "he" or "she", and
 * none is about health, money or death.
 *
 * Ids are kept on phones and in unfinished stories: never rename or reuse one.
 */
export type Question = { id: string; about: string; ask: string };

const TABLE = [
  { id: 'funniest', about: 'What is the funniest thing that ever happened to {N}?', ask: 'What is the funniest thing that ever happened to you?' },
  { id: 'laugh', about: 'When did you and {N} laugh the hardest?', ask: 'When did we laugh the hardest?' },
  { id: 'home', about: 'What was the home {N} grew up in like?', ask: 'What was the home you grew up in like?' },
  { id: 'cooking', about: 'What food makes you think of {N}?', ask: 'What food takes you back to when you were small?' },
  { id: 'first-job', about: "What was {N}'s first job?", ask: 'What was your first job?' },
  { id: 'song', about: 'What song makes you think of {N}?', ask: 'What song takes you back?' },
  { id: 'trouble', about: 'What did {N} get in trouble for as a child?', ask: 'What did you get in trouble for as a child?' },
  { id: 'trip', about: 'What is the best trip {N} ever took?', ask: 'What is the best trip you ever took?' },
  { id: 'kept', about: 'What did {N} keep for years, and why?', ask: 'What have you kept for years, and why?' },
  { id: 'best-friend', about: "Who was {N}'s best friend at school?", ask: 'Who was your best friend at school?' },
  { id: 'sunday', about: 'What was an ordinary Sunday like when {N} was small?', ask: 'What was an ordinary Sunday like when you were small?' },
  { id: 'name', about: 'How did {N} get that name?', ask: 'How did you get your name?' },
  { id: 'taught', about: 'Who taught {N} something that stuck?', ask: 'Who taught you something that stuck?' },
  { id: 'dream', about: 'What did {N} dream of being as a child?', ask: 'What did you dream of being as a child?' },
  { id: 'games', about: 'What games did {N} play as a child?', ask: 'What games did you play as a child?' },
  { id: 'advice', about: 'What is the best advice {N} ever gave you?', ask: 'What is the best advice you were ever given?' },
] as const satisfies readonly Question[];

export type QuestionId = (typeof TABLE)[number]['id'];
/** In the order they are asked. */
export const QUESTIONS: readonly (Question & { id: QuestionId })[] = TABLE;

export const isQuestionId = (key: string | undefined): key is QuestionId => QUESTIONS.some((q) => q.id === key);

const find = (id: QuestionId): Question => QUESTIONS.find((q) => q.id === id)!;

/** The question about someone, by the name you know them by. */
export const questionAbout = (id: QuestionId, name: string): string => find(id).about.split('{N}').join(name);

/** The message for the person themselves. Plain words: no link, no mention of the app (US-PROMPT-03). */
export const askThem = (id: QuestionId): string => `I have a question for you. ${find(id).ask} I'd love to write down your answer.`;

/** The message for someone else who knows or knew them. */
export const askSomeoneElse = (id: QuestionId, name: string): string =>
  `I've been thinking about ${name}. ${questionAbout(id, name)} I'd love to write down what you remember.`;
