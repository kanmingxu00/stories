import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import { PersonRow } from '@/ui/PersonRow';

const mockScale = { current: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockScale.current }),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: object) => <View {...p} /> };
});
/** Every photo is there, drawn from its id. */
jest.mock('@/photos/usePhotoUrl', () => ({
  usePhotoUrl: (id: string, size: string) => ({ source: { uri: `${id}/${size}` }, state: 'shown', attempt: 0, onLoad: jest.fn(), onError: jest.fn(), retry: jest.fn() }),
}));

const dad: ProfileSummary = { id: 'dad', name: 'Walter Rivera', bio: '', label: 'Dad', role: 'owner', isGhost: true, isSelf: false, storyCount: 0 };
const face = () => screen.queryByTestId('avatar-photo', { includeHiddenElements: true })?.props.source.uri;

it('US-SELF-04: a person in Search and on You has their face, or their initials', async () => {
  await render(<PersonRow profile={{ ...dad, face: 'dad-face' }} />);
  expect(face()).toBe('dad-face/card');
  expect(screen.getByRole('button', { name: 'Dad, Walter Rivera' })).toBeTruthy();
  await render(<PersonRow profile={{ ...dad, face: null }} />);
  expect(face()).toBeUndefined();
});

it.each([[1, 'row'], [3.1, 'column']])('US-A11Y-01: at text scale %s the face and the name are in a %s', async (scale, direction) => {
  mockScale.current = scale;
  await render(<PersonRow profile={dad} />);
  let node = screen.getByText('Walter Rivera').parent!;
  while (StyleSheet.flatten(node.props.style)?.flexDirection === undefined) node = node.parent!;
  expect(StyleSheet.flatten(node.props.style).flexDirection).toBe(direction);
  mockScale.current = 1;
});
