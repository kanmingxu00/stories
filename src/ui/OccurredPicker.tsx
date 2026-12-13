import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { formatOccurred, MONTH_NAMES, precisionOf, validateOccurred, type Precision } from '@/domain/occurred';
import type { OccurredDate } from '@/domain/types';

import { Button, Chip, Field, Row, Segmented, Text } from './components';
import { space } from './theme';

const PRECISIONS: { value: Precision; label: string }[] = [
  { value: 'day', label: 'Exact day' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'decade', label: 'Decade' },
];

function withPrecision(date: OccurredDate, precision: Precision): OccurredDate {
  const { year } = date.from;
  const month = date.from.month ?? 1;
  const day = date.from.day ?? 1;
  const circa = date.circa;
  switch (precision) {
    case 'day':
      return { from: { year, month, day }, circa };
    case 'month':
      return { from: { year, month }, circa };
    case 'year':
      return { from: { year }, circa };
    case 'decade':
      return { from: { year: Math.floor(year / 10) * 10 }, decade: true, circa };
  }
}

/**
 * When did it happen? Optional and fuzzy by design (TAP-02). With no date it is
 * one link, "Add when it happened", that opens the choices with an empty,
 * focused year; no date is set until four digits are typed (US-DATE-05,
 * decisions 2026-12-12 Dates). With a date it is one line ("When: 1962 ·
 * Change"), so the date never stands between the story and Save. The open
 * choices can remove the date again, and open by themselves if the date is
 * invalid.
 */
export function OccurredPicker({
  value,
  onChange,
}: {
  value: OccurredDate | null;
  onChange: (next: OccurredDate | null) => void;
}) {
  const [yearText, setYearText] = useState(value ? String(value.from.year) : '');
  const [dayText, setDayText] = useState(value?.from.day ? String(value.from.day) : '');
  const error = value ? validateOccurred(value) : null;
  const [open, setOpen] = useState(false);
  // The precision chosen before a year is typed (used only while there is no date).
  const [draftPrecision, setDraftPrecision] = useState<Precision>('year');

  if (value == null && !open) {
    return (
      <Row style={{ flexWrap: 'wrap' }}>
        <Button
          testID="occurred-change"
          kind="ghost"
          small
          label="Add when it happened"
          onPress={() => {
            setYearText('');
            setDayText('');
            setDraftPrecision('year');
            setOpen(true);
          }}
        />
      </Row>
    );
  }

  const precision = value ? precisionOf(value) : draftPrecision;

  if (value && !open && !error) {
    return (
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Text style={{ flexShrink: 1 }}>When: {formatOccurred(value)}</Text>
        <Button testID="occurred-change" kind="ghost" small label="Change" onPress={() => setOpen(true)} />
      </Row>
    );
  }

  const setYear = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 4);
    setYearText(digits);
    const year = Number(digits);
    if (digits.length !== 4) return;
    if (value) {
      onChange({ ...value, from: { ...value.from, year: value.decade ? Math.floor(year / 10) * 10 : year } });
    } else {
      // The first date, written only now that a whole year is typed.
      const next = withPrecision({ from: { year } }, precision);
      const day = Number(dayText);
      onChange(precision === 'day' && day ? { ...next, from: { ...next.from, day } } : next);
    }
  };

  const setDay = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setDayText(digits);
    if (digits && value) onChange({ ...value, from: { ...value.from, day: Number(digits) } });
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
          if (!value) {
            setDraftPrecision(p);
            return;
          }
          const next = withPrecision(value, p);
          setYearText(String(next.from.year));
          setDayText(next.from.day ? String(next.from.day) : '');
          onChange(next);
        }}
      />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field
            label={precision === 'decade' ? 'Decade starting' : 'Year'}
            value={yearText}
            onChangeText={setYear}
            keyboardType="number-pad"
            maxLength={4}
            autoFocus={open}
            testID="occurred-year"
          />
        </View>
        {precision === 'day' ? (
          <View style={{ width: 96 }}>
            <Field label="Day" value={dayText} onChangeText={setDay} keyboardType="number-pad" maxLength={2} />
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
              onPress={() => onChange({ ...value, from: { ...value.from, month: i + 1 } })}
            />
          ))}
        </ScrollView>
      ) : null}
      {value ? (
        <Row>
          <Chip
            label="Around then"
            selected={value.circa}
            onPress={() => onChange({ ...value, circa: !value.circa })}
          />
          <Text variant="caption" muted style={{ flex: 1 }}>
            {error ? null : formatOccurred(value)}
          </Text>
        </Row>
      ) : null}
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
      <Row style={{ flexWrap: 'wrap' }}>
        <Button
          testID="occurred-remove"
          kind="ghost"
          small
          label="Remove date"
          onPress={() => {
            setOpen(false);
            onChange(null);
          }}
        />
      </Row>
    </View>
  );
}
