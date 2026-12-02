import { Platform, StyleSheet } from 'react-native';

export const lectiioColors = {
  navy: '#071C37',
  blue: '#0874A4',
  deepBlue: '#0B4571',
  ice: '#D7F0FF',
  white: '#FFFFFF',
  canvas: '#EFF5FA',
  field: '#F6F9FC',
  line: '#D8E4EF',
  secondary: '#526980',
} as const;

export const lectiioStyles = StyleSheet.create({
  blueGradient: {
    backgroundColor: lectiioColors.deepBlue,
    backgroundImage: `linear-gradient(165deg, ${lectiioColors.blue} 0%, ${lectiioColors.deepBlue} 47%, ${lectiioColors.navy} 96%)`,
  },
  wordmark: {
    color: lectiioColors.white,
    fontFamily: Platform.select({ ios: 'Georgia', web: 'Georgia, serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
  },
  button: {
    minHeight: 58,
    paddingHorizontal: 22,
    paddingVertical: 15,
    borderRadius: 19,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
});
