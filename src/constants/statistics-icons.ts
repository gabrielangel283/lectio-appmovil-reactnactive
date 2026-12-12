import type { SymbolViewProps } from 'expo-symbols';

export const statisticsIcons = {
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  filter: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  down: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  up: { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' },
  back: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  forward: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  pages: { ios: 'book', android: 'auto_stories', web: 'auto_stories' },
  time: { ios: 'timer', android: 'timer', web: 'timer' },
  sessions: { ios: 'list.bullet', android: 'format_list_bulleted', web: 'format_list_bulleted' },
  activeDays: { ios: 'calendar.badge.checkmark', android: 'event_available', web: 'event_available' },
  goal: { ios: 'target', android: 'flag', web: 'flag' },
  best: { ios: 'trophy', android: 'emoji_events', web: 'emoji_events' },
  line: { ios: 'chart.line.uptrend.xyaxis', android: 'show_chart', web: 'show_chart' },
  bars: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
  books: { ios: 'books.vertical', android: 'menu_book', web: 'menu_book' },
} as const satisfies Record<string, SymbolViewProps['name']>;
