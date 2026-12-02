import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ReadingBook } from '@/components/reading-book';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';

export default function LoginScreen() {
  const [noticeVisible, setNoticeVisible] = useState(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  function openNotice() {
    Keyboard.dismiss();
    setNoticeVisible(true);
  }

  function closeNotice() {
    setNoticeVisible(false);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.banner, lectiioStyles.blueGradient]}>
            <View pointerEvents="none" style={styles.bannerCircle} />
            <Text style={[lectiioStyles.wordmark, styles.brand]}>Lectiio</Text>
            <ReadingBook width={84} />
          </View>

          <View style={styles.form}>
            <Text accessibilityRole="header" style={styles.title}>
              Inicia sesión
            </Text>

            <View style={styles.field}>
              <Text style={styles.label}>Correo electrónico</Text>
              <TextInput
                accessibilityLabel="Correo electrónico"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                keyboardType="email-address"
                onSubmitEditing={() => passwordInput.current?.focus()}
                placeholder="nombre@ejemplo.com"
                placeholderTextColor={lectiioColors.secondary}
                returnKeyType="next"
                style={styles.input}
                submitBehavior="submit"
                underlineColorAndroid="transparent"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Contraseña</Text>
              <TextInput
                ref={passwordInput}
                accessibilityLabel="Contraseña"
                autoCapitalize="none"
                autoComplete="current-password"
                autoCorrect={false}
                returnKeyType="done"
                secureTextEntry
                style={styles.input}
                underlineColorAndroid="transparent"
              />
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={openNotice}
              style={({ pressed }) => [
                lectiioStyles.button,
                styles.submit,
                pressed && lectiioStyles.pressed,
              ]}>
              <Text style={[lectiioStyles.buttonText, styles.submitText]}>Iniciar sesión</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={noticeVisible} onRequestClose={closeNotice} transparent>
        <View accessibilityViewIsModal style={styles.modal}>
          <Pressable
            accessibilityLabel="Cerrar aviso"
            accessibilityRole="button"
            onPress={closeNotice}
            style={styles.backdrop}
          />
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.noticeText}>
              Logueo en procesa
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: lectiioColors.canvas,
  },
  content: {
    width: '100%',
    maxWidth: 450,
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 24,
  },
  banner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 150,
    paddingTop: 21,
    paddingBottom: 36,
    paddingHorizontal: 24,
    borderRadius: 26,
    overflow: 'hidden',
  },
  bannerCircle: {
    position: 'absolute',
    top: -91,
    right: -32,
    width: 212,
    height: 212,
    borderRadius: 106,
    borderColor: 'rgba(215, 240, 255, 0.18)',
    borderWidth: 1,
    backgroundColor: 'rgba(215, 240, 255, 0.08)',
  },
  brand: {
    flexShrink: 1,
    fontSize: 41,
    letterSpacing: -1.4,
  },
  form: {
    backgroundColor: lectiioColors.white,
    marginTop: -20,
    padding: 22,
    gap: 18,
    borderWidth: 1,
    borderColor: lectiioColors.line,
    borderRadius: 26,
  },
  title: {
    marginBottom: 2,
    color: lectiioColors.navy,
    fontSize: 29,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  field: {
    gap: 7,
  },
  label: {
    color: lectiioColors.navy,
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    minHeight: 54,
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: lectiioColors.field,
    borderColor: lectiioColors.line,
    borderWidth: 1,
    borderRadius: 15,
    color: lectiioColors.navy,
    fontSize: 16,
  },
  submit: {
    marginTop: 3,
    backgroundColor: lectiioColors.navy,
  },
  submitText: {
    flexShrink: 1,
    color: lectiioColors.white,
  },
  modal: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(7, 28, 55, 0.56)',
  },
  notice: {
    width: '100%',
    maxWidth: 332,
    alignItems: 'center',
    borderRadius: 25,
    backgroundColor: lectiioColors.white,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  noticeText: {
    color: lectiioColors.navy,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
});
