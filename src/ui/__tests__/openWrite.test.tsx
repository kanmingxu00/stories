import { act, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { renderRouter } from 'expo-router/testing-library';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { openWrite, takeAdded, writeAboutAdded } from '@/ui/openWrite';

// REL-1 (US-COMPOSE-06): run with the real router, because what went wrong was
// a second set of tabs opening over the first, with a second, empty Write.

let opened = 0;
function Write() {
  // Counts the Write tabs ever made.
  useEffect(() => {
    opened += 1;
  }, []);
  return <Text>Write</Text>;
}

async function start() {
  opened = 0;
  await renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/_layout': () => (
        <Tabs>
          <Tabs.Screen name="index" />
          <Tabs.Screen name="create" />
        </Tabs>
      ),
      '(tabs)/index': () => <Text>Home</Text>,
      '(tabs)/create': Write,
      'person/[id]': () => <Text>Person</Text>,
      'person/new': { default: () => <Text>Add</Text> },
    },
    { initialUrl: '/' },
  );
  await act(async () => router.push('/create'));
  expect(opened).toBe(1);
}
const state = () => JSON.stringify((screen as unknown as { getRouterState(): unknown }).getRouterState());

describe('US-COMPOSE-06 opening Write from another screen', () => {
  it.each(['/person/dad', '/person/new'] as const)('US-COMPOSE-06: from %s goes back to the one Write there is', async (from) => {
    await start();
    await act(async () => router.push(from));
    await act(async () => openWrite({ about: 'dad' }));
    expect(screen).toHavePathname('/create');
    expect(screen).toHaveSearchParams({ about: 'dad' });
    expect(opened).toBe(1);
    expect(state().match(/"name":"\(tabs\)"/g)).toHaveLength(1);
  });

  it('US-COMPOSE-06: from the tabs just opens Write, with only what it was given', async () => {
    await start();
    await act(async () => router.push('/'));
    await act(async () => openWrite({ prompt: 'starter' }));
    expect(screen).toHavePathname('/create');
    expect(screen).toHaveSearchParams({ prompt: 'starter' });
    expect(opened).toBe(1);
  });
});

// Shows the test can see the fault: this is what the old buttons did.
it('US-COMPOSE-06: a plain push from a page opens a second set of tabs', async () => {
  await start();
  await act(async () => router.push('/person/dad'));
  await act(async () => router.push('/create'));
  expect(state().match(/"name":"\(tabs\)"/g)).toHaveLength(2);
});

describe('US-GHOST-05 someone just added', () => {
  const june = { id: 'june', name: 'June Rivera', label: 'Grandma' };
  it('US-GHOST-05: is known once, and only for that person', async () => {
    await start();
    await act(async () => writeAboutAdded(june));
    expect(takeAdded('dad')).toBeNull();
    await act(async () => writeAboutAdded(june));
    expect(takeAdded('june')).toEqual(june);
    expect(takeAdded('june')).toBeNull();
    expect(takeAdded(undefined)).toBeNull();
  });
});
