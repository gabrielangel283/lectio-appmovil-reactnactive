import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function BookCover({ url, large = false }: { url: string | null; large?: boolean }) {
  const colors = useTheme();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.cover, large && styles.large, { backgroundColor: colors.backgroundSelected }]}>
      <SymbolView
        name={{ ios: 'book.closed', android: 'book', web: 'book' }}
        size={large ? 48 : 26}
        tintColor={colors.accent}
      />
      {url && failedUrl !== url && (
        <Image
          source={{ uri: url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          recyclingKey={url}
          onError={() => setFailedUrl(url)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    width: 68,
    height: 100,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { width: 150, height: 220, borderRadius: 16 },
});
