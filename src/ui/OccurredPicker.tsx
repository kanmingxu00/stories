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
 * When did it happen? Fuzzy by design; defaults to today. Starts as one line
 * ("When: 12 Dec 2026 · Change") so the date never stands between the story
 * and Save; the full choices open on Change, or by themselves if the date is
 * invalid.
 */
export function OccurredPicker({
  value,
  onChange,
}: {
  value: OccurredDate;
  onChange: (next: OccurredDate) => void;
}) {
  const precision = precisionOf(value);
  const [yearText, setYearText] = useState(String(value.from.year));
  const [dayText, setDayText] = useState(value.from.day ? String(value.from.day) : '');
  const error = validateOccurred(value);
  const [open, setOpen] = useState(false);

  if (!open && !error) {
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
    if (digits.length === 4) {
      onChange({ ...value, from: { ...value.from, year: value.decade ? Math.floor(year / 10) * 10 : year } });
    }
  };

  const setDay = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setDayText(digits);
    if (digits) onChange({ ...value, from: { ...value.from, day: Number(digits) } });
  };

  return (
    <View style={{ gap: space.md }}>
      <Text variant="overline" muted>
        WHEN DID IT HAPPEN?
      </Text>
      <Segmented
        label="Date precision"
        options={PRECISIONS}
        value={precision}
        onChange={(p) => {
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
            testID="occurred-year"
          />
        </View>
        {precision === 'day' ? (
          <View style={{ width: 96 }}>
            <Field label="Day" value={dayText} onChangeText={setDay} keyboardType="number-pad" maxLength={2} />
          </View>
        ) : null}
      </Row>
      {precision === 'day' || precision === 'month' ? (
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
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
