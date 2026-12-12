import type { StatisticsDateFieldProps } from './statistics-date-field';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

export function StatisticsDateField({ label, value, maximum, onChange }: StatisticsDateFieldProps) {
  const colors = useTheme();
  const scheme = useColorScheme();

  return (
    <label style={{ display: 'flex', flex: 1, minWidth: 120, flexDirection: 'column', gap: 6,
      fontFamily: 'system-ui, sans-serif', fontSize: 13, fontWeight: 700, color: colors.textSecondary }}>
      {label}
      <input type="date" value={value} max={maximum} onChange={(event) => onChange(event.currentTarget.value)}
        style={{ boxSizing: 'border-box', minWidth: 0, width: '100%', minHeight: 48, border: `1px solid ${colors.fieldBorder}`,
          borderRadius: 12, padding: '8px 10px', backgroundColor: colors.field, color: colors.text,
          colorScheme: scheme === 'dark' ? 'dark' : 'light', outlineColor: colors.accent,
          fontFamily: 'inherit', fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }} />
    </label>
  );
}
