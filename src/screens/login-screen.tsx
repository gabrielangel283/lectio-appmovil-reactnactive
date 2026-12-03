import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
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
import { loginResolver } from '@/resolvers/login';
import type { LoginCredentials } from '@/schemas';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const submitting = useRef(false);
  const {
    control, handleSubmit, reset, clearErrors, setError, setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginCredentials>({
    defaultValues: { email: '', password: '' },
    resolver: loginResolver,
  });

  function clearFieldError(field: keyof LoginCredentials) {
    clearErrors(field);
    clearErrors('root.server');
  }

  async function enterApp(credentials: LoginCredentials) {
    if (submitting.current) return;
    Keyboard.dismiss();
    clearErrors('root.server');
    submitting.current = true;
    try {
      await signIn(credentials);
      reset();
      setIsPasswordVisible(false);
      // Stack.Protected abre las rutas privadas cuando cambia la sesión.
    } catch (error) {
      setError('root.server', {
        type: 'server',
        message: getApiErrorMessage(error),
      });
    } finally {
      submitting.current = false;
    }
  }

  function submit() {
    return handleSubmit(enterApp)();
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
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
              <Controller
                control={control}
                name="email"
                render={({ field }) => (
                  <TextInput
                    ref={field.ref}
                    accessibilityLabel="Correo electrónico"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    keyboardType="email-address"
                    editable={!isSubmitting}
                    value={field.value}
                    onBlur={field.onBlur}
                    onChangeText={(value) => {
                      field.onChange(value);
                      clearFieldError('email');
                    }}
                    onSubmitEditing={() => setFocus('password')}
                    placeholder="nombre@ejemplo.com"
                    placeholderTextColor={lectiioColors.secondary}
                    returnKeyType="next"
                    style={[styles.input, errors.email && styles.invalidInput]}
                    submitBehavior="submit"
                    underlineColorAndroid="transparent"
                  />
                )}
              />
              {errors.email?.message && (
                <Text accessibilityRole="alert" style={styles.error}>{errors.email.message}</Text>
              )}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Contraseña</Text>
              <Controller
                control={control}
                name="password"
                render={({ field }) => (
                  <View>
                    <TextInput
                      ref={field.ref}
                      accessibilityLabel="Contraseña"
                      autoCapitalize="none"
                      autoComplete="current-password"
                      autoCorrect={false}
                      returnKeyType="done"
                      editable={!isSubmitting}
                      value={field.value}
                      onBlur={field.onBlur}
                      onChangeText={(value) => {
                        field.onChange(value);
                        clearFieldError('password');
                      }}
                      onSubmitEditing={() => void submit()}
                      secureTextEntry={!isPasswordVisible}
                      style={[styles.input, styles.passwordInput, errors.password && styles.invalidInput]}
                      underlineColorAndroid="transparent"
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={isPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      accessibilityState={{ disabled: isSubmitting }}
                      disabled={isSubmitting}
                      onPress={() => setIsPasswordVisible((visible) => !visible)}
                      style={({ pressed }) => [styles.passwordToggle, pressed && lectiioStyles.pressed]}>
                      <SymbolView
                        accessible={false}
                        pointerEvents="none"
                        name={isPasswordVisible
                          ? { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }
                          : { ios: 'eye', android: 'visibility', web: 'visibility' }}
                        size={22}
                        tintColor={lectiioColors.secondary}
                      />
                    </Pressable>
                  </View>
                )}
              />
              {errors.password?.message && (
                <Text accessibilityRole="alert" style={styles.error}>{errors.password.message}</Text>
              )}
            </View>

            {errors.root?.server?.message && (
              <Text accessibilityRole="alert" style={styles.error}>{errors.root.server.message}</Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
              disabled={isSubmitting}
              onPress={() => void submit()}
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
  scroll: {
    flex: 1,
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
  passwordInput: {
    paddingRight: 60,
  },
  passwordToggle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 4,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submit: {
    marginTop: 3,
    backgroundColor: lectiioColors.navy,
  },
  invalidInput: {
    borderColor: '#B42318',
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
