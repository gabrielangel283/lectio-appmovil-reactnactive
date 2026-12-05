import { Link } from 'expo-router';
import { useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import type { ReadingPeriod } from '@/api/reading-period';
import { useTheme } from '@/hooks/use-theme';
import { formatReadingDate } from '@/utils/library';
import { formatShortReadingDate, readingDayWindow, readingWeekWindow } from '@/utils/reading-period';
import { formatReadingDuration } from '@/utils/reading-timer';

const numbers = new Intl.NumberFormat('es-PE');
const compact = new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 });
const axisWidth = 53;
const top = 12;
const baseline = 150;

export function readingPages(pages: number): string {
  return pages === 1 ? '1 página' : `${numbers.format(pages)} páginas`;
}

function durationLabel(seconds: number | null): string {
  return seconds === null ? 'Sin tiempo registrado' : formatReadingDuration(seconds);
}

function timeTick(seconds: number): string {
  if (seconds >= 3600) return `${compact.format(seconds / 3600)} h`;
  if (seconds >= 60) return `${compact.format(seconds / 60)} min`;
  return `${compact.format(seconds)} s`;
}

function ChartCard({ title, children }: PropsWithChildren<{ title: string }>) {
  const colors = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

function DateSpan({ start, end }: { start: string; end: string }) {
  const colors = useTheme();
  return (
    <Text style={[styles.copy, { color: colors.textSecondary }]}>
      {start === end ? formatReadingDate(start) : `${formatReadingDate(start)} – ${formatReadingDate(end)}`}
    </Text>
  );
}

type ChartRow = { label: string; amount: string; tick: string; value: number };

function ChartData({ title, rows }: { title: string; rows: readonly Pick<ChartRow, 'label' | 'amount'>[] }) {
  const [expanded, setExpanded] = useState(false);
  const colors = useTheme();
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${expanded ? 'Ocultar' : 'Ver'} datos de ${title.toLowerCase()}`}
        accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => setExpanded(!expanded)} style={styles.action}>
        <Text style={[styles.actionLabel, { color: colors.accent }]}>{expanded ? 'Ocultar datos' : 'Ver datos'}</Text>
      </Pressable>
      {expanded && rows.map((row, index) => (
        <View key={index} style={[styles.dataRow, { borderColor: colors.border }]}>
          <Text style={[styles.dataLabel, { color: colors.text }]}>{row.label}</Text>
          <Text style={[styles.dataAmount, { color: colors.textSecondary }]}>{row.amount}</Text>
        </View>
      ))}
    </View>
  );
}

function SeriesPlot({ rows, bars, selected, onSelect }: {
  rows: readonly ChartRow[];
  bars: boolean;
  selected: number | null;
  onSelect: (index: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const colors = useTheme();
  const half = Math.max(1, Math.ceil(Math.max(...rows.map(({ value }) => value)) / 2));
  const maximum = half * 2;
  const step = (width - axisWidth - 2) / rows.length;
  const x = (index: number) => axisWidth + (index + 0.5) * step;
  const y = (value: number) => baseline - (value / maximum) * (baseline - top);
  const labelTick = bars ? timeTick : (value: number) => compact.format(value);

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      <View pointerEvents="none" aria-hidden>
        <Svg width="100%" height={164}>
          {width > axisWidth && (
            <>
              {[maximum, half, 0].map((tick) => (
                <Line key={tick} x1={axisWidth} x2={width - 2} y1={y(tick)} y2={y(tick)} stroke={colors.border} />
              ))}
              {[maximum, half, 0].map((tick) => (
                <SvgText key={tick} x={axisWidth - 7} y={y(tick) + 3} textAnchor="end" fontSize={11} fill={colors.textSecondary}>
                  {labelTick(tick)}
                </SvgText>
              ))}
              {!bars && rows.length > 1 && (
                <Polyline points={rows.map((row, index) => `${x(index)},${y(row.value)}`).join(' ')}
                  fill="none" stroke={colors.accent} strokeWidth={2.5} strokeLinejoin="round" />
              )}
              {rows.map(({ value }, index) => {
                const active = selected === index;
                const barWidth = Math.min(step * 0.65, 36);
                if (bars && value > 0) {
                  return <Rect key={index} x={x(index) - barWidth / 2} y={y(value)} width={barWidth}
                    height={baseline - y(value)} rx={3} fill={colors.accent} opacity={active ? 1 : 0.72} />;
                }
                return !bars || active ? <Circle key={index} cx={x(index)} cy={y(value)} r={active ? 4 : 2.4}
                  fill={colors.accent} stroke={active ? colors.backgroundElement : undefined} strokeWidth={2} /> : null;
              })}
            </>
          )}
        </Svg>
      </View>
      <View style={styles.plotTargets} aria-hidden importantForAccessibility="no-hide-descendants">
        {rows.map((_, index) => (
          <Pressable key={index} accessible={false} focusable={false} tabIndex={-1} onPress={() => onSelect(index)} style={styles.target} />
        ))}
      </View>
      <View style={styles.axisDates} aria-hidden>
        <Text style={[styles.axisLabel, { color: colors.textSecondary }]}>{rows[0].tick}</Text>
        {rows.length > 1 && <Text style={[styles.axisLabel, { color: colors.textSecondary }]}>{rows[rows.length - 1].tick}</Text>}
      </View>
    </View>
  );
}

export function ReadingWindowChart({ period, weekly = false }: { period: ReadingPeriod; weekly?: boolean }) {
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const colors = useTheme();
  const title = weekly ? 'Tiempo de lectura por semana' : 'Páginas leídas por día';
  const window = weekly ? readingWeekWindow(period, offset) : readingDayWindow(period, offset);
  const rows = window.rows.map((row): ChartRow => 'date' in row ? {
    label: formatReadingDate(row.date), tick: formatShortReadingDate(row.date), amount: readingPages(row.pages), value: row.pages,
  } : {
    label: row.start === row.end ? formatReadingDate(row.start) : `${formatReadingDate(row.start)} – ${formatReadingDate(row.end)}`,
    tick: formatShortReadingDate(row.start), amount: durationLabel(row.seconds), value: row.seconds ?? 0,
  });
  const first = window.rows[0];
  const last = window.rows[window.rows.length - 1];
  const detail = selected === null ? undefined : rows[selected];

  function move(next: number) {
    setOffset(next);
    setSelected(null);
  }

  return (
    <ChartCard title={title}>
      <DateSpan start={'date' in first ? first.date : first.start} end={'date' in last ? last.date : last.end} />
      <SeriesPlot rows={rows} bars={weekly} selected={selected} onSelect={setSelected} />
      {detail && (
        <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.detail, { color: colors.text, backgroundColor: colors.backgroundSelected }]}>
          {detail.label} · {detail.amount}
        </Text>
      )}
      {(window.hasOlder || offset > 0) && (
        <View style={styles.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel={weekly ? 'Ver semanas anteriores' : 'Ver días anteriores'}
            disabled={!window.hasOlder} onPress={() => move(offset + 1)} style={styles.action}>
            <Text style={[styles.actionLabel, { color: window.hasOlder ? colors.accent : colors.textSecondary }]}>‹ Anterior</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={weekly ? 'Ver semanas siguientes' : 'Ver días siguientes'}
            disabled={offset === 0} onPress={() => move(offset - 1)} style={styles.action}>
            <Text style={[styles.actionLabel, { color: offset > 0 ? colors.accent : colors.textSecondary }]}>Siguiente ›</Text>
          </Pressable>
        </View>
      )}
      <ChartData title={title} rows={rows} />
    </ChartCard>
  );
}

export function ReadingBooksChart({ books }: { books: ReadingPeriod['top_books'] }) {
  const colors = useTheme();
  const title = 'Libros con mayor avance';
  const maximum = books[0]?.pages_read ?? 1;
  return (
    <ChartCard title={title}>
      {books.length === 0 ? (
        <Text style={[styles.copy, { color: colors.textSecondary }]}>Aún no avanzaste páginas en este período.</Text>
      ) : (
        <>
          {books.map((book) => {
            const amount = readingPages(book.pages_read);
            return (
              <Link key={book.user_book_id} href={{ pathname: '/biblioteca/[userBookId]', params: { userBookId: book.user_book_id, seccion: 'historial' } }}
                style={styles.book} asChild>
                <Pressable accessibilityRole="link" accessibilityLabel={`${book.book_title}, ${amount}`} accessibilityHint="Abre el historial del libro">
                  <View style={styles.bookLabels}>
                    <Text style={[styles.dataLabel, styles.bookTitle, { color: colors.text }]}>{book.book_title}</Text>
                    <Text style={[styles.dataAmount, { color: colors.textSecondary }]}>{amount} ›</Text>
                  </View>
                  <View aria-hidden style={[styles.bookTrack, { backgroundColor: colors.backgroundSelected }]}>
                    <View style={[styles.bookBar, { width: `${book.pages_read / maximum * 100}%`, backgroundColor: colors.accent }]} />
                  </View>
                </Pressable>
              </Link>
            );
          })}
          <ChartData title={title} rows={books.map((book) => ({ label: book.book_title, amount: readingPages(book.pages_read) }))} />
        </>
      )}
    </ChartCard>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 8 },
  heading: { fontSize: 17, fontWeight: '800' },
  copy: { fontSize: 13, lineHeight: 19 },
  plotTargets: { position: 'absolute', top: 0, height: 164, left: axisWidth, right: 2, flexDirection: 'row' },
  target: { flex: 1 },
  axisDates: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: axisWidth, gap: 6 },
  axisLabel: { fontSize: 11 },
  detail: { borderRadius: 8, padding: 8, fontSize: 13, fontWeight: '600' },
  nav: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8 },
  action: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  actionLabel: { fontSize: 14, fontWeight: '700' },
  dataRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  dataLabel: { flexShrink: 1, fontSize: 13 },
  dataAmount: { fontSize: 13, fontWeight: '600' },
  book: { gap: 6, minHeight: 44, paddingVertical: 5, justifyContent: 'center' },
  bookLabels: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 10 },
  bookTitle: { fontSize: 14, fontWeight: '700' },
  bookTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  bookBar: { height: '100%', minWidth: 2, borderRadius: 4 },
});
