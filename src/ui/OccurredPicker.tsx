import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { MONTH_NAMES, precisionOf, spokenOccurred, validateOccurred, type Precision } from '@/domain/occurred';
import type { OccurredDate } from '@/domain/types';

import { Announced } from './Announced';
import { Button, Chip, Field, Row, Segmented, Text } from './components';
import { space } from './theme';

const PRECISIONS: { value: Precision; label: string }[] = [
  { value: 'day', label: 'Exact day' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'decade', label: 'Decade' },
];

/**
 * The date at a precision, keeping only the parts already known: choosing
 * Month or Exact day never invents January or the 1st (US-DATE-05). Until a
 * month is picked the date stays at the year.
 */
function withPrecision(date: OccurredDate, precision: Precision): OccurredDate {
  const { year, month, day } = date.from;
  const circa = date.circa;
  switch (precision) {
    case 'day':
      return { from: month == null ? { year } : day == null ? { year, month } : { year, month, day }, circa };
    case 'month':
      return { from: month == null ? { year } : { year, month }, circa };
    case 'year':
      return { from: { year }, circa };
    case 'decade':
      return { from: { year: Math.floor(year / 10) * 10 }, decade: true, circa };
  }
}

const RANK: Record<Precision, number> = { year: 0, month: 1, day: 2, decade: -1 };

/** Said on leaving the field, and by the screen when Save is tapped while the date is unfinished. */
export const INCOMPLETE_YEAR = 'Type all four digits of the year, or remove the date.';
export const DAY_NEEDS_MONTH = 'Choose the month too, or clear the day.';

/** Whether two dates are the same, however they were built. */
function sameDate(a: OccurredDate | null, b: OccurredDate | null): boolean {
  const key = (d: OccurredDate | null) =>
    d && [d.from, d.to].map((p) => [p?.year, p?.month, p?.day].join('-')).join('/') + `${!!d.decade}${!!d.circa}`;
  return key(a) === key(b);
}

/**
 * When did it happen? Optional and fuzzy by design (TAP-02). With no date it is
 * one link, "Add when it happened", that opens the choices with an empty,
 * focused year; no date is set until four digits are typed (US-DATE-05,
 * decisions 2026-12-12 Dates). With a date it is one line ("When: 1962 ·
 * Change"), so the date never stands between the story and Save. The open
 * choices can remove the date again, and open by themselves if the date is
 * invalid. What the fields show is what is saved (REL-10): emptying Day drops
 * the day, and a part-typed year or a day with no month is reported through
 * `onIncomplete`, so the screen can hold Save instead of losing it. A different
 * `value` from outside (a restored draft) replaces what the fields show.
 */
export function OccurredPicker({
  value,
  onChange,
  onIncomplete,
  inputAccessoryViewID,
}: {
  value: OccurredDate | null;
  onChange: (next: OccurredDate | null) => void;
  /** Told when `value` isn't what the fields show, with the sentence that says what to finish. */
  onIncomplete?: (incomplete: boolean, message?: string) => void;
  /** The keyboard bar for Year and Day: a number pad has no other way to close. */
  inputAccessoryViewID?: string;
}) {
  const [yearText, setYearText] = useState(value ? String(value.from.year) : '');
  const [dayText, setDayText] = useState(value?.from.day ? String(value.from.day) : '');
  const error = value ? validateOccurred(value) : null;
  const [open, setOpen] = useState(false);
  // The precision chosen that the date can't hold yet: before a year is typed,
  // or Month / Exact day before a month is picked.
  const [draftPrecision, setDraftPrecision] = useState<Precision>(value ? precisionOf(value) : 'year');

  const [leftYear, setLeftYear] = useState(false);
  const [leftDay, setLeftDay] = useState(false);

  // The last date this picker wrote or was given; any other `value` came from outside.
  const [known, setKnown] = useState(value);
  if (!sameDate(value, known)) {
    setKnown(value);
    setYearText(value ? String(value.from.year) : '');
    setDayText(value?.from.day ? String(value.from.day) : '');
    setDraftPrecision(value ? precisionOf(value) : 'year');
    setLeftYear(false);
    setLeftDay(false);
    setOpen(false);
  }
  const write = (next: OccurredDate | null) => {
    setKnown(next);
    onChange(next);
  };

  const held = value ? precisionOf(value) : null;
  const precision =
    !held || (held !== 'decade' && draftPrecision !== 'decade' && RANK[draftPrecision] > RANK[held]) ? draftPrecision : held;

  const dayTyped = precision === 'day' && dayText.length > 0;
  // Opening the choices and typing nothing is no date, not half of one.
  const yearUnfinished = yearText.length > 0 ? yearText.length < 4 : value != null || dayTyped;
  const dayUnfinished = dayTyped && value != null && value.from.month == null;
  const unfinished = yearUnfinished ? INCOMPLETE_YEAR : dayUnfinished ? DAY_NEEDS_MONTH : null;
  useEffect(() => {
    if (unfinished) onIncomplete?.(true, unfinished);
    else onIncomplete?.(false);
  }, [unfinished, onIncomplete]);

  if (value == null && !open) {
    return (
      <Row style={{ flexWrap: 'wrap' }}>
        <Button
          testID="occurred-change"
          kind="ghost"
          small
          align="start"
          label="Add when it happened (optional)"
          onPress={() => {
            setYearText('');
            setDayText('');
            setLeftYear(false);
            setLeftDay(false);
            setDraftPrecision('year');
            setOpen(true);
          }}
        />
      </Row>
    );
  }

  if (value && !open && !error && !unfinished) {
    return (
      <Row stack style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Text style={{ flexShrink: 1 }}>When: {spokenOccurred(value)}</Text>
        <Button testID="occurred-change" kind="ghost" small align="end" label="Change" onPress={() => setOpen(true)} />
      </Row>
    );
  }

  // An edit keeps the choices open, so putting an impossible date right doesn't
  // close them (and the keyboard) halfway through.
  const edit = (next: OccurredDate) => {
    setOpen(true);
    write(next);
  };

  const setYear = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 4);
    setYearText(digits);
    const year = Number(digits);
    if (digits.length !== 4) return;
    setLeftYear(false);
    if (value) {
      edit({ ...value, from: { ...value.from, year: value.decade ? Math.floor(year / 10) * 10 : year } });
    } else {
      // The first date, written only now that a whole year is typed. A month (and
      // any day typed already) joins it once a month is picked.
      edit(withPrecision({ from: { year } }, precision));
    }
  };

  const setDay = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setDayText(digits);
    // A day only counts once there is a month to hold it.
    if (value?.from.month == null) return;
    const { year, month } = value.from;
    edit({ ...value, from: digits ? { year, month, day: Number(digits) } : { year, month } });
  };

  return (
    <View style={{ gap: space.md }}>
      <Text variant="overline" muted>
        When did it happen?
      </Text>
      <Segmented
        label="Date precision"
        options={PRECISIONS}
        value={precision}
        onChange={(p) => {
          setDraftPrecision(p);
          if (!value) return;
          const next = withPrecision(value, p);
          // A part-typed year stays as typed: the old one must not come back over it.
          if (!yearUnfinished) setYearText(String(next.from.year));
          setDayText(next.from.day != null ? String(next.from.day) : '');
          edit(next);
        }}
      />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field
            label={precision === 'decade' ? 'Decade starting' : 'Year'}
            value={yearText}
            onChangeText={setYear}
            onFocus={() => setLeftYear(false)}
            onBlur={() => setLeftYear(true)}
            error={yearUnfinished && leftYear ? INCOMPLETE_YEAR : undefined}
            inputAccessoryViewID={inputAccessoryViewID}
            keyboardType="number-pad"
            maxLength={4}
            autoFocus={open}
            testID="occurred-year"
          />
        </View>
        {precision === 'day' ? (
          <View style={{ width: 96 }}>
            <Field
              label="Day"
              value={dayText}
              onChangeText={setDay}
              onFocus={() => setLeftDay(false)}
              onBlur={() => setLeftDay(true)}
              inputAccessoryViewID={inputAccessoryViewID}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
        ) : null}
      </Row>
      {value && (precision === 'day' || precision === 'month') ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {MONTH_NAMES.map((name, i) => (
            <Chip
              key={name}
              label={name}
              selected={value.from.month === i + 1}
              onPress={() => {
                const day = precision === 'day' ? (value.from.day ?? (dayText ? Number(dayText) : undefined)) : undefined;
                edit({ ...value, from: day != null ? { year: value.from.year, month: i + 1, day } : { year: value.from.year, month: i + 1 } });
              }}
            />
          ))}
        </ScrollView>
      ) : null}
      {/* Below the months, so it never moves them out from under a finger. */}
      {dayUnfinished && leftDay ? (
        <Announced variant="caption" color="danger">
          {DAY_NEEDS_MONTH}
        </Announced>
      ) : null}
      {value ? (
        <Row>
          <Chip
            label="Around then"
            selected={value.circa}
            onPress={() => edit({ ...value, circa: !value.circa })}
          />
          <Text variant="caption" muted style={{ flex: 1 }}>
            {error || unfinished ? null : spokenOccurred(value)}
          </Text>
        </Row>
      ) : null}
      {error ? (
        <Announced variant="caption" color="danger">
          {error}
        </Announced>
      ) : null}
      <Row style={{ flexWrap: 'wrap' }}>
        <Button
          testID="occurred-remove"
          kind="ghost"
          small
          align="start"
          label="Remove date"
          onPress={() => {
            setYearText('');
            setDayText('');
            setLeftYear(false);
            setLeftDay(false);
            setOpen(false);
            write(null);
          }}
        />
      </Row>
    </View>
  );
}
