import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getApiErrorMessage } from '@/api/errors';
import { useAuth } from '@/auth/provider';
import { ReadingBook } from '@/components/reading-book';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  async function enterApp() {
    if (submitting.current) return;
    Keyboard.dismiss();
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage('Ingresa tu correo y contraseña.');
      return;
    }
    submitting.current = true;
    setIsSubmitting(true);
    try {
      await signIn({ email: email.trim(), password });
      // Stack.Protected abre las rutas privadas cuando cambia la sesión.
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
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
                editable={!isSubmitting}
                value={email}
                onChangeText={setEmail}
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
                editable={!isSubmitting}
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={() => void enterApp()}
                secureTextEntry
                style={styles.input}
                underlineColorAndroid="transparent"
              />
            </View>

            {errorMessage && <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text>}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
              disabled={isSubmitting}
              onPress={() => void enterApp()}
              style={({ pressed }) => [
                lectiioStyles.button,
                styles.submit,
                isSubmitting && lectiioStyles.pressed,
                pressed && lectiioStyles.pressed,
              ]}>
              {isSubmitting && <ActivityIndicator color={lectiioColors.white} />}
              <Text style={[lectiioStyles.buttonText, styles.submitText]}>
                {isSubmitting ? 'Iniciando sesión…' : 'Iniciar sesión'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  error: {
    color: '#B42318',
    fontSize: 14,
    lineHeight: 20,
  },
  submitText: {
    flexShrink: 1,
    color: lectiioColors.white,
  },
});
