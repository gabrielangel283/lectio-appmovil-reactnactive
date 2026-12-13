import { CameraView, type BarcodeScanningResult } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { AddBookButton } from '@/components/add-book-button';
import { useTheme } from '@/hooks/use-theme';
import { isIsbn13, normalizeIsbn } from '@/utils/isbn';

export function IsbnScanner({ onIsbn, onManual, onSearch }: {
  onIsbn: (isbn: string) => void;
  onManual: () => void;
  onSearch: () => void;
}) {
  const colors = useTheme();
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [unavailable, setUnavailable] = useState(false);
  const [invalidCode, setInvalidCode] = useState(false);
  const scanned = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  function scan({ data }: BarcodeScanningResult) {
    if (scanned.current) return;
    const isbn = normalizeIsbn(data);
    if (!isIsbn13(isbn)) {
      setInvalidCode(true);
      return;
    }
    scanned.current = true;
    onIsbn(isbn);
  }

  return (
    <View style={styles.scanner}>
      {unavailable ? (
        <Text accessibilityRole="alert" style={{ color: colors.error }}>La cámara no está disponible.</Text>
      ) : (
        <>
          <Text style={{ color: colors.textSecondary }}>Apunta al código de barras ISBN de la contraportada.</Text>
          {focused && active && (
            <View style={styles.preview}>
              <CameraView
                facing="back"
                style={StyleSheet.absoluteFill}
                barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
                onBarcodeScanned={scan}
                onMountError={() => setUnavailable(true)}
              />
              <View pointerEvents="none" style={styles.guide} aria-hidden />
            </View>
          )}
          {invalidCode && (
            <Text accessibilityRole="alert" style={{ color: colors.error }}>Ese código no es un ISBN válido. Apunta al código que comienza por 978 o 979.</Text>
          )}
        </>
      )}
      <AddBookButton label="Buscar por título o autor" onPress={() => {
        scanned.current = true;
        onSearch();
      }} secondary />
      <AddBookButton label="Ingresar datos manualmente" onPress={() => {
        scanned.current = true;
        onManual();
      }} secondary />
    </View>
  );
}

const styles = StyleSheet.create({
  scanner: { gap: 16 },
  preview: { minHeight: 280, overflow: 'hidden', borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#172438' },
  guide: { width: '80%', height: 96, borderWidth: 2, borderRadius: 14, borderColor: '#FFFFFF' },
});
