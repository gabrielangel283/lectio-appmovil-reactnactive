import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { lectiioColors } from '@/constants/lectiio';

export default function SessionLoadingScreen() {
  return (
    <View style={styles.screen}>
      <ActivityIndicator accessibilityLabel="Verificando sesión" size="large" color={lectiioColors.blue} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: lectiioColors.canvas,
  },
});
