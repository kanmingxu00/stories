import { ActionSheetIOS } from 'react-native';

type Menu = typeof import('../menu');

const TINT = '#A4492A';

describe('US-A11Y-02: showMenu is the standard iOS menu', () => {
  let showMenu: Menu['showMenu'];
  let sheet: jest.SpyInstance;
  let now: jest.SpyInstance;

  beforeEach(() => {
    jest.isolateModules(() => {
      showMenu = (jest.requireActual('../menu') as Menu).showMenu;
    });
    sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation(() => {});
    now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
  });
  afterEach(() => jest.restoreAllMocks());

  const items = () => [
    { label: 'Edit story', onPress: jest.fn() },
    { label: 'History', onPress: jest.fn() },
    { label: 'Delete story', destructive: true, onPress: jest.fn() },
  ];

  it('adds Cancel last and marks which item destroys something', () => {
    showMenu(items(), TINT);
    expect(sheet.mock.calls[0][0]).toEqual({
      options: ['Edit story', 'History', 'Delete story', 'Cancel'],
      cancelButtonIndex: 3,
      destructiveButtonIndex: 2,
      tintColor: TINT,
    });
  });

  it('runs the chosen item only, and nothing on Cancel', () => {
    const list = items();
    showMenu(list, TINT);
    const choose = sheet.mock.calls[0][1] as (i: number) => void;
    choose(3);
    for (const i of list) expect(i.onPress).not.toHaveBeenCalled();
    choose(1);
    expect(list.map((i) => i.onPress.mock.calls.length)).toEqual([0, 1, 0]);
  });

  it('marks nothing when nothing is destructive, and every item that is', () => {
    showMenu([{ label: 'History', onPress: jest.fn() }], TINT);
    expect(sheet.mock.calls[0][0].destructiveButtonIndex).toBeUndefined();
    now.mockReturnValue(1_001_000);
    showMenu(items().map((i) => ({ ...i, destructive: true })), TINT);
    expect(sheet.mock.calls[1][0].destructiveButtonIndex).toEqual([0, 1, 2]);
  });

  it('a double tap opens one menu, and it opens again after 600 ms', () => {
    showMenu(items(), TINT);
    now.mockReturnValue(1_000_599);
    showMenu(items(), TINT);
    expect(sheet).toHaveBeenCalledTimes(1);
    now.mockReturnValue(1_000_600);
    showMenu(items(), TINT);
    expect(sheet).toHaveBeenCalledTimes(2);
  });

  it('still opens after the phone clock is set back', () => {
    showMenu(items(), TINT);
    now.mockReturnValue(1_000_000 - 3_600_000);
    showMenu(items(), TINT);
    expect(sheet).toHaveBeenCalledTimes(2);
  });
});
