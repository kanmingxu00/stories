import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Alert, Share, View } from 'react-native';

import type { LiveStory, ProfileSummary } from '@/api/contract';
import { useDontBringBack, useMe, useProfiles, useSetHomeQuiet, useStoryFromThisMonth } from '@/api/hooks';
import { storyHeading } from '@/domain/book';
import { askSomeoneElse, askThem, questionAbout } from '@/domain/questions';
import {
  anotherQuestion,
  currentQuestion,
  dayKey,
  mayShowOlder,
  olderDone,
  olderHeading,
  olderShown,
  questionShown,
  type Card as QuestionCard,
} from '@/domain/returning';

import { Announced } from './Announced';
import { Button, Card, Row, Text } from './components';
import { NextStep, useQuiet } from './NextStory';
import { openWrite } from './openWrite';
import { useReturning } from './returning';
import { aboutLine, MentionText, tellerName, writtenDownBy } from './story';

/**
 * The one gentle card above the feed: a story from this month in an earlier
 * year, or a question for this week, or a quiet way to write (US-PROMPT-01,
 * US-RESURF-01). Never more than one, never a number, nothing about what
 * wasn't done, and nobody the reader asked Home not to bring up.
 * `quietWhenBusy`: something else is above the feed, so the last of the three
 * stays away.
 */
export function ThisWeek({ quietWhenBusy }: { quietWhenBusy: boolean }) {
  const me = useMe();
  return me.data ? <Place accountId={me.data.id} busy={quietWhenBusy} /> : null;
}

function Place({ accountId, busy }: { accountId: string; busy: boolean }) {
  const now = new Date();
  const profiles = useProfiles();
  const quiet = useQuiet();
  const { state, change } = useReturning(accountId);
  const wantsOlder = !!state && mayShowOlder(state, now);
  const older = useStoryFromThisMonth(dayKey(now), wantsOlder);

  // Nothing until everything is known, so nothing appears and then gives way.
  // When the quiet list can't be had, nothing at all: never risk naming someone.
  if (!profiles.data || !state || typeof quiet === 'string') return null;
  // No answer is coming without a signal; the older story is an extra.
  if (wantsOlder && older.isPending && older.fetchStatus !== 'paused') return null;

  // The one here may be from before someone in it was made quiet, and stays when a reload fails.
  const hushed = !!older.data?.people.some((p) => quiet.has(p.id));
  if (wantsOlder && hushed && older.fetchStatus === 'fetching') return null;
  const story = wantsOlder && !hushed ? older.data : null;
  const heading = story ? olderHeading(story.occurred, now) : null;
  if (story && heading) {
    return (
      <OlderStory
        key={story.id}
        story={story}
        heading={heading}
        people={profiles.data}
        onShown={() => void change((s) => olderShown(s, story.id))}
        onDone={() => change((s) => olderDone(s, story.id))}
      />
    );
  }

  const people = profiles.data.filter((p) => !p.isSelf && !quiet.has(p.id));
  const question = currentQuestion(state, people, now);
  const person = people.find((p) => p.id === question?.card.p);
  if (!question || !person) return busy ? null : <NextStep />;
  return (
    <WeekQuestion
      card={question.card}
      more={question.more}
      person={person}
      onShown={() => void change((s) => questionShown(s, people))}
      onAnother={() => void change((s) => anotherQuestion(s, people))}
    />
  );
}

const nameOf = (p: ProfileSummary) => p.label ?? p.name;

/** Who "Nothing about …" offers: someone remembered first, then someone it is about, then its teller. Never me. */
function personToName(story: LiveStory, people: ProfileSummary[]): ProfileSummary | undefined {
  const inIt = story.people.flatMap((sp) => {
    const page = people.find((p) => p.id === sp.id && !p.isSelf);
    return page ? [{ page, isTeller: sp.isTeller }] : [];
  });
  return (inIt.find((x) => x.page.isRemembered) ?? inIt.find((x) => !x.isTeller) ?? inIt[0])?.page;
}

function OlderStory({
  story,
  heading,
  people,
  onShown,
  onDone,
}: {
  story: LiveStory;
  heading: string;
  people: ProfileSummary[];
  onShown: () => void;
  onDone: () => Promise<void>;
}) {
  // Marked done before the lists reload, or the server's next pick would flash up here.
  const putAway = useDontBringBack(onDone);
  const setQuiet = useSetHomeQuiet(onDone);
  useShown(story.id, onShown);

  const busy = putAway.isPending || setQuiet.isPending;
  const failed = !busy && (putAway.isError || setQuiet.isError);
  const person = personToName(story, people);
  const writer = writtenDownBy(story);
  const about = aboutLine(story);
  const told = `Told by ${tellerName(story)}${writer ? `, written down by ${writer}` : ''}${about ? ` · ${about}` : ''}`;
  const ask = () => {
    putAway.reset();
    setQuiet.reset();
    Alert.alert('Put this story away?', "Home won't bring it up again. It stays everywhere else, and only you see this change.", [
      { text: 'Not this story', onPress: () => putAway.mutate(story.id) },
      ...(person ? [{ text: `Nothing about ${nameOf(person)}`, onPress: () => setQuiet.mutate({ profileId: person.id, quiet: true }) }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };
  return (
    <View testID="older-story">
      <Card>
        <Text variant="caption" muted>
          {heading}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {storyHeading(story)}
        </Text>
        <Text variant="caption" muted>
          {told}
        </Text>
        {/* Without a title its first words are the heading already. */}
        {story.title.trim() ? <MentionText body={story.body} numberOfLines={2} /> : null}
        <Row stack>
          <Button
            testID="older-story-read"
            kind="secondary"
            small
            label="Read it"
            accessibilityLabel={`Read it: ${storyHeading(story)}`}
            onPress={() => {
              void onDone();
              router.push(`/story/${story.id}`);
            }}
          />
          <Button testID="older-story-away" kind="ghost" small label="Not this one" accessibilityLabel={`Not this one: ${storyHeading(story)}`} disabled={busy} onPress={ask} />
        </Row>
        {failed ? <Announced color="danger">{"Couldn't save that. Try again."}</Announced> : null}
      </Card>
    </View>
  );
}

function WeekQuestion({
  card,
  more,
  person,
  onShown,
  onAnother,
}: {
  card: QuestionCard;
  more: boolean;
  person: ProfileSummary;
  onShown: () => void;
  onAnother: () => void;
}) {
  const key = `${card.p}:${card.q}`;
  const name = nameOf(person);
  // Kept with the question it is about: another question, or someone else, starts afresh.
  const [open, setOpen] = useState<{ card: string; what: 'asking' | 'failed' } | null>(null);
  const isOpen = (what: 'asking' | 'failed') => open?.card === key && open.what === what;
  // They may be marked as remembered while the choice is open (US-PROMPT-05).
  const asking = isOpen('asking') && !person.isRemembered;
  useShown(key, onShown);

  // VoiceOver goes to the new question, not on to the feed.
  const question = useRef<ComponentRef<typeof View>>(null);
  const turned = useRef(false);
  useEffect(() => {
    if (turned.current && question.current) AccessibilityInfo.sendAccessibilityEvent(question.current, 'focus');
    turned.current = false;
  }, [key]);

  // The share sheet sends it, or not: the app is never told to whom.
  const share = async (message: string) => {
    try {
      await Share.share({ message });
      setOpen(null);
    } catch {
      setOpen({ card: key, what: 'failed' });
    }
  };
  const ask = () => {
    setOpen(null);
    // Someone remembered is asked about, never asked (US-PROMPT-05). Whether
    // anyone else can be asked isn't known, so that is the reader's to say.
    if (person.isRemembered) void share(askSomeoneElse(card.q, name));
    else setOpen({ card: key, what: 'asking' });
  };
  return (
    <View testID="week-question">
      <Card>
        <Text variant="caption" muted>
          A question for this week
        </Text>
        <View ref={question} accessible accessibilityRole="header">
          <Text variant="heading">{questionAbout(card.q, name)}</Text>
        </View>
        {asking ? (
          <>
            <Text muted>Who are you asking?</Text>
            <Row stack style={{ flexWrap: 'wrap' }}>
              <Button
                testID="week-question-ask-them"
                small
                label={name}
                accessibilityLabel={`Ask ${name}`}
                onPress={() => share(askThem(card.q))}
              />
              <Button
                testID="week-question-ask-other"
                small
                label="Someone else"
                accessibilityLabel={`Ask someone else about ${name}`}
                onPress={() => share(askSomeoneElse(card.q, name))}
              />
              <Button testID="week-question-ask-cancel" kind="ghost" small label="Cancel" onPress={() => setOpen(null)} />
            </Row>
          </>
        ) : (
          <>
            <Row stack>
              <Button
                testID="week-question-write"
                small
                label="Write it down"
                onPress={() => openWrite({ about: person.id, prompt: card.q })}
              />
            </Row>
            <Row stack style={{ flexWrap: 'wrap' }}>
              <Button testID="week-question-ask" kind="ghost" small align="start" label="Ask this question" onPress={ask} />
              {more ? (
                <Button
                  testID="week-question-another"
                  kind="ghost"
                  small
                  align="start"
                  label="Another question"
                  onPress={() => {
                    turned.current = true;
                    onAnother();
                  }}
                />
              ) : null}
            </Row>
          </>
        )}
        {isOpen('failed') ? <Announced color="danger">{"Couldn't open sharing. Try again."}</Announced> : null}
      </Card>
    </View>
  );
}

/** Tells the record what is on screen: once for each thing shown, after it is drawn. */
function useShown(what: string, onShown: () => void) {
  const latest = useRef(onShown);
  useEffect(() => {
    latest.current = onShown;
  });
  useEffect(() => latest.current(), [what]);
}
