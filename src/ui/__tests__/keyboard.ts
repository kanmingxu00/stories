import { act, fireEvent, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, Dimensions } from 'react-native';

const HEIGHT = 336;
const frame = (height: number) => {
  const window = Dimensions.get('window');
  return { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: window.height - height, width: window.width, height: HEIGHT } };
};

/** Tap into a field: iOS brings the keyboard up. */
export async function raiseKeyboard(field: string = 'story-body') {
  await fireEvent(screen.getByTestId(field), 'focus');
  // On the phone focus also reaches the views around the field; here it stops at the first that listens.
  await fireEvent(screen.getByTestId('screen-scroll'), 'focus');
  await act(async () => void DeviceEventEmitter.emit('keyboardWillChangeFrame', frame(HEIGHT)));
}

/** The keyboard goes away. */
export async function lowerKeyboard() {
  await act(async () => {
    DeviceEventEmitter.emit('keyboardWillChangeFrame', frame(0));
    DeviceEventEmitter.emit('keyboardWillHide', frame(0));
  });
}
