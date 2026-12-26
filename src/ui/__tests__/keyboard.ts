import { act, fireEvent, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, Dimensions, TextInput } from 'react-native';

const HEIGHT = 336;
const frame = (height: number) => {
  const window = Dimensions.get('window');
  return { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: window.height - height, width: window.width, height: HEIGHT } };
};

/** Which field has the keyboard, as TextInput would know it on the phone. */
function focus(field: object | null) {
  const current = TextInput.State.currentlyFocusedInput as unknown as jest.Mock;
  const spy = jest.isMockFunction(current) ? current : jest.spyOn(TextInput.State, 'currentlyFocusedInput');
  spy.mockReturnValue(field as never);
}
const fieldNamed = (name: string) => ({ name });

/** Tap into a field: iOS brings the keyboard up. */
export async function raiseKeyboard(field: string = 'story-body') {
  focus(fieldNamed(field));
  await fireEvent(screen.getByTestId(field), 'focus');
  // On the phone focus also reaches the views around the field; here it stops at the first that listens.
  await fireEvent(screen.getByTestId('screen-scroll'), 'focus');
  await showKeyboard();
}

/** The keyboard comes up for whatever has focus, with no new onFocus. */
export const showKeyboard = () => act(async () => void DeviceEventEmitter.emit('keyboardWillChangeFrame', frame(HEIGHT)));

/** The keyboard comes up for a field on another screen, over this one. */
export async function keyboardElsewhere() {
  focus(fieldNamed('elsewhere'));
  await showKeyboard();
}

/** The keyboard goes away. */
export async function lowerKeyboard() {
  await act(async () => {
    DeviceEventEmitter.emit('keyboardWillChangeFrame', frame(0));
    DeviceEventEmitter.emit('keyboardWillHide', frame(0));
  });
}
