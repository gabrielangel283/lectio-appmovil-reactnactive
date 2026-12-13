import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useBooksForUser, type UserBook } from '@/api';
import { useReadingActivity } from '@/api/reading-activity';
import { useAuth } from '@/auth/provider';
import { HomeReadingActivity } from '@/components/home-reading-activity';
import { HomeReadingGoal } from '@/components/home-reading-goal';
import { SectionScreen } from '@/components/section-screen';
import { mainSections } from '@/constants/main-sections';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { filterLibrary, libraryHref } from '@/utils/library';

const stats = [
  { label: 'Total', status: 'all', rating: 'all', background: '#3359C5', icon: { ios: 'books.vertical', android: 'auto_stories', web: 'auto_stories' } },
  { label: 'Leídos', status: 'finished', rating: 'all', background: '#087D85', icon: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' } },
  { label: 'Por leer', status: 'want_to_read', rating: 'all', background: '#A85124', icon: { ios: 'clock', android: 'schedule', web: 'schedule' } },
  { label: '5 estrellas', status: 'all', rating: 5, background: '#AD3868', icon: { ios: 'star', android: 'star', web: 'star' } },
] as const;

const bookIcon = { ios: 'book.closed.fill', android: 'book', web: 'book' } as const;
const ringSize = 88;
const ringCenter = ringSize / 2;
const ringRadius = 37;
const ringLength = 2 * Math.PI * ringRadius;
const percentFormat = new Intl.NumberFormat('es-PE', { style: 'percent', maximumFractionDigits: 1 });

function ReadingProgress({ entry, isDark }: { entry?: UserBook; isDark: boolean }) {
  const value = entry ? Math.min(100, Math.max(0, entry.progress_percent)) : undefined;
  const percentage = value === undefined ? undefined : percentFormat.format(value / 100);

  return (
    <View style={[styles.progress, isDark && styles.darkProgress]}>
      <View style={styles.progressStripe} pointerEvents="none" />
      {value === undefined ? (
        <View style={styles.emptyProgressIcon} aria-hidden>
          <SymbolView name={bookIcon} size={27} tintColor="#FFFFFF" />
        </View>
      ) : (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progreso de lectura"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-valuetext={percentage}
          style={styles.ring}>
          <Svg width={ringSize} height={ringSize} aria-hidden>
            <Circle cx={ringCenter} cy={ringCenter} r={ringRadius} stroke="#BFDFFF" strokeOpacity={0.38} strokeWidth={7} fill="none" />
            {value > 0 && (
              <Circle
                cx={ringCenter}
                cy={ringCenter}
                r={ringRadius}
                stroke="#FFFFFF"
                strokeWidth={7}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={value < 100 ? [ringLength, ringLength] : undefined}
                strokeDashoffset={ringLength * (1 - value / 100)}
                transform={`rotate(-90 ${ringCenter} ${ringCenter})`}
              />
            )}
          </Svg>
          <View style={styles.ringCenter} aria-hidden>
            <Text style={styles.progressValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
              {percentage}
            </Text>
          </View>
        </View>
      )}
      <View style={styles.progressCopy}>
        <Text style={styles.progressLabel}>En lectura</Text>
        {entry ? (
          <>
            <Text style={styles.progressTitle} numberOfLines={2}>{entry.book.title}</Text>
            <Text style={styles.progressDetails}>Página {entry.current_page} de {entry.book.total_pages}</Text>
            <Link href={{ pathname: '/biblioteca/[userBookId]', params: { userBookId: entry.id, seccion: 'resumen' } }}
              style={styles.progressAction} asChild>
              <Pressable accessibilityRole="link" accessibilityHint="Abre el resumen del libro">
                <Text style={styles.progressActionLabel}>Continuar lectura</Text>
              </Pressable>
            </Link>
          </>
        ) : (
          <Text style={styles.progressTitle}>No tienes libros en lectura</Text>
        )}
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { user, changeReadingGoal, changeWeeklyReadingGoal } = useAuth();
  const { data: books, error } = useBooksForUser(user?.id);
  const activity = useReadingActivity(user?.id);
  const colors = useTheme();
  const isDark = useColorScheme() === 'dark';
  const { width, fontScale } = useWindowDimensions();
  const compactStats = width < 360 || fontScale > 1.25;
  const textColor = { color: colors.text };
  const secondaryColor = { color: colors.textSecondary };
  const cardColors = { backgroundColor: colors.backgroundElement, borderColor: colors.border };
  const iconColors = { backgroundColor: colors.backgroundSelected };

  let reading: UserBook | undefined;
  for (const book of books ?? []) {
    // The API lists the most recently updated books first, so a tie keeps the first entry.
    if (book.status === 'reading' && (!reading || book.progress_percent > reading.progress_percent)) {
      reading = book;
    }
  }

  return (
    <SectionScreen {...mainSections.inicio}>
      <Text style={[styles.greeting, textColor]}>Hola {user?.name}</Text>
      {user && (
        <HomeReadingGoal key={user.id} dailyGoal={activity.data?.daily_page_goal ?? user.daily_page_goal}
          activity={activity.data} loading={activity.isPending}
          onSaveDaily={changeReadingGoal} onSaveWeekly={changeWeeklyReadingGoal} />
      )}
      {books && (
        <>
          <ReadingProgress entry={reading} isDark={isDark} />
          <View style={styles.stats}>
            {stats.map(({ label, status, rating, background, icon }) => {
              const count = filterLibrary(books, '', status, rating).length;
              return (
                <Link key={label} href={libraryHref(status, rating)} style={[styles.statCard, compactStats && styles.compactStatCard, cardColors]} asChild>
                  <Pressable accessibilityRole="link" accessibilityLabel={`${label}, ${count} ${count === 1 ? 'libro' : 'libros'}`}
                    accessibilityHint="Muestra estos libros en Biblioteca">
                    <View style={[styles.statIcon, { backgroundColor: background }]} aria-hidden>
                      <SymbolView name={icon} size={17} tintColor="#FFFFFF" />
                    </View>
                    <Text style={[styles.statValue, textColor]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{count}</Text>
                    <Text style={[styles.statLabel, secondaryColor]}>{label}</Text>
                  </Pressable>
                </Link>
              );
            })}
          </View>
        </>
      )}
      <HomeReadingActivity activity={activity} reading={reading} emptyLibrary={books?.length === 0} />
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={[styles.heading, textColor]}>Mis libros</Text>
        <Link href={libraryHref()} style={styles.libraryAction} asChild>
          <Pressable accessibilityRole="link">
            <Text style={[styles.libraryActionLabel, { color: colors.accent }]}>Ver biblioteca</Text>
          </Pressable>
        </Link>
      </View>

      {!books ? (
        error ? (
          <Text style={{ color: colors.error }}>No se pudieron cargar tus libros. Inténtalo más tarde.</Text>
        ) : (
          <Text style={secondaryColor}>Cargando libros...</Text>
        )
      ) : books.length === 0 ? (
        <Text style={secondaryColor}>Aún no tienes libros en tu biblioteca.</Text>
      ) : (
        <View style={styles.books}>
          {books.slice(0, 3).map((item) => (
            <Link key={item.id} href={{ pathname: '/biblioteca/[userBookId]', params: { userBookId: item.id } }}
              style={[styles.book, cardColors]} asChild>
              <Pressable accessibilityRole="link" accessibilityHint="Abre el detalle del libro">
                <View style={[styles.bookIcon, iconColors]} aria-hidden>
                  <SymbolView name={bookIcon} size={18} tintColor={colors.accent} />
                </View>
                <View style={styles.bookCopy}>
                  <Text style={[styles.title, textColor]} numberOfLines={2}>{item.book.title}</Text>
                  <Text style={[styles.author, secondaryColor]} numberOfLines={2}>{item.book.authors}</Text>
                </View>
              </Pressable>
            </Link>
          ))}
        </View>
      )}
    </SectionScreen>
  );
}

const styles = StyleSheet.create({
  greeting: {
    fontSize: 18,
    marginBottom: 20,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 124,
    padding: 14,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#1269B6',
    backgroundImage: 'linear-gradient(130deg, #106CB5 0%, #2354B9 100%)',
  },
  darkProgress: {
    backgroundColor: '#19508F',
    backgroundImage: 'linear-gradient(130deg, #195A9C 0%, #244681 100%)',
  },
  progressStripe: {
    position: 'absolute',
    top: -30,
    bottom: -30,
    right: -42,
    width: '52%',
    transform: [{ skewX: '-23deg' }],
    backgroundColor: 'rgba(157, 220, 255, 0.12)',
  },
  ring: {
    width: ringSize,
    height: ringSize,
  },
  ringCenter: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  progressValue: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    width: '100%',
  },
  emptyProgressIcon: {
    width: 58,
    height: 58,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  progressCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  progressLabel: {
    color: '#DEEDFF',
    fontSize: 13,
    fontWeight: '600',
  },
  progressTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  progressDetails: {
    color: '#DEEDFF',
    fontSize: 12,
  },
  progressAction: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  progressActionLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
    marginBottom: 22,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingHorizontal: 3,
    paddingVertical: 8,
    gap: 4,
    borderRadius: 13,
    borderWidth: 1,
  },
  compactStatCard: { flexBasis: '46%' },
  statIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  statValue: {
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    maxWidth: '100%',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  headingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, marginBottom: 4 },
  heading: { fontSize: 20, fontWeight: '700' },
  libraryAction: { minHeight: 44, justifyContent: 'center' },
  libraryActionLabel: { fontSize: 14, fontWeight: '700' },
  books: {
    gap: 8,
  },
  book: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  bookIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  author: {
    fontSize: 14,
  },
});
