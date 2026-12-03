import type { SymbolViewProps } from 'expo-symbols';

type MainSection = {
  title: string;
  description: string;
  icon: SymbolViewProps['name'];
};

export const mainSections = {
  inicio: {
    title: 'Inicio',
    description: 'Tu espacio de lectura empieza aquí.',
    icon: { ios: 'house', android: 'home', web: 'home' },
  },
  biblioteca: {
    title: 'Biblioteca',
    description: 'Aquí encontrarás tus libros.',
    icon: { ios: 'books.vertical', android: 'book', web: 'book' },
  },
  estadisticas: {
    title: 'Estadísticas',
    description: 'Aquí podrás ver tu progreso de lectura.',
    icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
  },
  perfil: {
    title: 'Perfil',
    description: 'Aquí encontrarás tu espacio personal.',
    icon: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  },
} satisfies Record<string, MainSection>;
