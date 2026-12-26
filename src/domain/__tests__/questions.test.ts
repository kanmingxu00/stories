import { askSomeoneElse, askThem, isQuestionId, questionAbout, QUESTIONS } from '@/domain/questions';

describe('US-PROMPT-05: the questions', () => {
  it('US-PROMPT-05: there are 16, each with its own id, and none is the starter question', () => {
    expect(QUESTIONS).toHaveLength(16);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(16);
    expect(isQuestionId('starter')).toBe(false);
    expect(isQuestionId('first-job')).toBe(true);
    expect(isQuestionId(undefined)).toBe(false);
    expect(isQuestionId('toString')).toBe(false);
  });

  it.each(QUESTIONS.map((q) => [q.id, q] as const))('US-PROMPT-05: "%s" names the person, is short, and assumes nothing about them', (_id, q) => {
    expect(q.about).toContain('{N}');
    expect(q.ask).not.toContain('{N}');
    for (const text of [questionAbout(q.id, 'Grandmama!'), q.ask]) {
      expect(text.length).toBeLessThan(70);
      expect(text).toMatch(/^[A-Z].*[^ ]\?$/);
      expect(text).not.toMatch(/\b(he|she|his|her|hers|him)\b/i);
      expect(text).not.toMatch(/\b(died|death|dead|alive|still|sick|ill|money|paid)\b/i);
    }
  });

  it('US-PROMPT-02: a name goes in as it is written', () => {
    expect(questionAbout('first-job', 'Dad')).toBe("What was Dad's first job?");
    expect(questionAbout('song', '$& Sons')).toBe('What song makes you think of $& Sons?');
  });

  it('US-PROMPT-03: the messages are plain words, with no link and no mention of the app', () => {
    expect(askThem('first-job')).toBe("I have a question for you. What was your first job? I'd love to write down your answer.");
    expect(askSomeoneElse('first-job', 'Dad')).toBe(
      "I've been thinking about Dad. What was Dad's first job? I'd love to write down what you remember.",
    );
  });
});
