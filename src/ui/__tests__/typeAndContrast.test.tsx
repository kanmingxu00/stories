import { render, screen } from '@testing-library/react-native';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { StyleSheet } from 'react-native';

import { Button, Field } from '@/ui/components';
import { TAB_BAR_FALLBACK, screenBottomPadding } from '@/ui/insets';
import { maxFontScale, palettes, space, type } from '@/ui/theme';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const pressableStyle = (node: { props: { style?: unknown } }) => {
  const s = node.props.style;
  return StyleSheet.flatten((typeof s === 'function' ? s({ pressed: false }) : s) as never) ?? {};
};

describe('US-A11Y-01: meaningful text is at least 15 pt and not in capitals', () => {
  it('caption and overline are at least 15 pt; overline has no letter spacing', () => {
    expect(type.caption.fontSize).toBeGreaterThanOrEqual(15);
    expect(type.caption.lineHeight).toBeGreaterThanOrEqual(20);
    expect(type.overline.fontSize).toBeGreaterThanOrEqual(15);
    expect('letterSpacing' in type.overline).toBe(false);
  });

  it('a story being read is larger than the text around it and stops growing at about 53 pt', () => {
    expect(type.reading).toMatchObject({ fontFamily: type.body.fontFamily, fontSize: 19, lineHeight: 30 });
    expect(maxFontScale.reading).toBe(2.8);
  });

  it('a field label is shown as written, not in capitals', async () => {
    await render(<Field label="Title (optional)" value="" onChangeText={() => {}} />);
    expect(screen.getByText('Title (optional)')).toBeOnTheScreen();
  });

  it('no source turns text into capitals (toUpperCase or a capitals label)', () => {
    const root = path.join(__dirname, '..', '..');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = path.join(dir, name);
        if (statSync(p).isDirectory()) {
          if (name !== '__tests__') walk(p);
        } else if (p.endsWith('.tsx')) files.push(p);
      }
    };
    walk(path.join(root, 'ui'));
    walk(path.join(root, 'app'));
    const hits: string[] = [];
    for (const f of files) {
      readFileSync(f, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          // toUpperCase, textTransform uppercase, or a JSX text line of two or more capital words.
          // Sentence case (only the first letter, `charAt(0).toUpperCase()`) is fine.
          const unsentenced = line.replace(/charAt\(0\)\.toUpperCase\(\)/g, '');
          if (/toUpperCase\(|textTransform:\s*'uppercase'|^\s*[A-Z]{2,}(\s+[A-Z?']{2,})+\??\s*$/.test(unsentenced)) {
            hits.push(`${path.relative(root, f)}:${i + 1}: ${line.trim()}`);
          }
        });
    }
    expect(hits).toEqual([]);
  });
});

describe('US-A11Y-03: input edges and disabled buttons', () => {
  it.each(['light', 'dark'] as const)('inputBorder is at least 3:1 on background and surface (%s)', (scheme) => {
    const p = palettes[scheme];
    expect(ratio(p.inputBorder, p.background)).toBeGreaterThanOrEqual(3);
    expect(ratio(p.inputBorder, p.surface)).toBeGreaterThanOrEqual(3);
  });

  it.each(['light', 'dark'] as const)('a switch that is on stands out from its white thumb and the page (%s)', (scheme) => {
    const p = palettes[scheme];
    for (const other of ['#FFFFFF', p.background, p.surface]) expect(ratio(p.switchTrack, other)).toBeGreaterThanOrEqual(3);
  });

  it.each(['light', 'dark'] as const)('words on the page, on cards and in the option track are at least 4.5:1 (%s)', (scheme) => {
    const p = palettes[scheme];
    for (const [a, b] of [
      [p.accent, p.background],
      [p.accent, p.surface],
      [p.danger, p.background],
      [p.danger, p.surface],
      [p.textMuted, p.surface],
      [p.textMuted, p.surfaceSunken],
    ]) expect(ratio(a, b)).toBeGreaterThanOrEqual(4.5);
  });

  it('a field draws its edge with inputBorder', async () => {
    await render(<Field label="Name" value="" onChangeText={() => {}} />);
    const input = screen.getByLabelText('Name');
    const s = StyleSheet.flatten(input.props.style);
    expect(s.borderColor).toBe(palettes.light.inputBorder);
    expect(s.borderWidth).toBeGreaterThanOrEqual(1);
  });

  it.each(['primary', 'secondary', 'danger', 'ghost'] as const)(
    'a disabled %s button has a neutral fill and muted label, not a faded accent',
    async (kind) => {
      await render(<Button kind={kind} disabled label="Save story" onPress={() => {}} />);
      const button = screen.getByRole('button', { name: 'Save story' });
      const s = pressableStyle(button);
      expect(s.backgroundColor).toBe(palettes.light.surfaceSunken);
      expect(s.opacity ?? 1).toBe(1);
      expect(StyleSheet.flatten(screen.getByText('Save story').props.style).color).toBe(palettes.light.textMuted);
    },
  );

  it('an enabled primary button keeps the accent fill', async () => {
    await render(<Button label="Save story" onPress={() => {}} />);
    expect(pressableStyle(screen.getByRole('button', { name: 'Save story' })).backgroundColor).toBe(palettes.light.accent);
  });
});

describe('US-A11Y-01: tab screens scroll their last control clear of the tab bar', () => {
  it('uses the safe area that the tab bar reports when it is taller than the fallback', () => {
    expect(screenBottomPadding({ tab: true, safeBottom: 120 })).toBe(120 + space.xl);
  });

  it('never ends a tab screen less than the fallback tab bar height', () => {
    expect(screenBottomPadding({ tab: true, safeBottom: 34 })).toBe(TAB_BAR_FALLBACK + space.xl);
    expect(screenBottomPadding({ tab: true, safeBottom: 0 })).toBe(TAB_BAR_FALLBACK + space.xl);
  });

  it('a stack screen only clears the home indicator', () => {
    expect(screenBottomPadding({ tab: false, safeBottom: 34 })).toBe(34 + space.xl);
  });
});
