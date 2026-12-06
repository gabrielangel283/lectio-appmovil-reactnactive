import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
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
import { getGitHubCredentials, getGoogleIdToken } from '@/auth/social-auth';
import { ReadingBook } from '@/components/reading-book';
import { lectiioColors, lectiioStyles } from '@/constants/lectiio';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { loginResolver } from '@/resolvers/login';
import type { LoginCredentials } from '@/schemas';

const socialOptions = [
  { method: 'google', label: 'Continuar con Google' },
  { method: 'github', label: 'Continuar con GitHub' },
] as const;

type LoginAttempt =
  | { method: 'password'; credentials: LoginCredentials }
  | { method: (typeof socialOptions)[number]['method'] };

export default function LoginScreen() {
  const { signIn, signInWithGoogle, signInWithGitHub } = useAuth();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const styles = loginStyles[scheme];
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [activeMethod, setActiveMethod] = useState<LoginAttempt['method'] | null>(null);
  const submitting = useRef(false);
  const {
    control, handleSubmit, reset, clearErrors, setError, setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginCredentials>({
    defaultValues: { email: '', password: '' },
    resolver: loginResolver,
  });
  const isBusy = isSubmitting || activeMethod !== null;
  const showSocialOptions = Platform.OS === 'android' || Platform.OS === 'ios';

  function clearFieldError(field: keyof LoginCredentials) {
    clearErrors(field);
    clearErrors('root.server');
  }

  async function enterApp(attempt: LoginAttempt) {
    if (submitting.current) return;
    Keyboard.dismiss();
    clearErrors('root.server');
    submitting.current = true;
    setActiveMethod(attempt.method);
    try {
      if (attempt.method === 'password') {
        await signIn(attempt.credentials);
      } else if (attempt.method === 'google') {
        const idToken = await getGoogleIdToken();
        if (!idToken) return;
        await signInWithGoogle(idToken);
      } else {
        const credentials = await getGitHubCredentials();
        if (!credentials) return;
        await signInWithGitHub(credentials);
      }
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
      setActiveMethod(null);
    }
  }

  function submit() {
    if (submitting.current) return;
    return handleSubmit((credentials) => enterApp({ method: 'password', credentials }))();
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.banner}>
            <View pointerEvents="none" style={styles.bannerStripe} />
            <Text style={[lectiioStyles.wordmark, styles.brand]}>Lectiio</Text>
            <View style={styles.illustration}>
              <ReadingBook width={188} />
            </View>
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
                    keyboardAppearance={scheme}
                    keyboardType="email-address"
                    editable={!isBusy}
                    value={field.value}
                    onBlur={field.onBlur}
                    onChangeText={(value) => {
                      field.onChange(value);
                      clearFieldError('email');
                    }}
                    onSubmitEditing={() => setFocus('password')}
                    placeholder="nombre@ejemplo.com"
                    placeholderTextColor={colors.textSecondary}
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
                      keyboardAppearance={scheme}
                      returnKeyType="done"
                      editable={!isBusy}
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
                      accessibilityState={{ disabled: isBusy }}
                      disabled={isBusy}
                      onPress={() => setIsPasswordVisible((visible) => !visible)}
                      style={({ pressed }) => [styles.passwordToggle, pressed && lectiioStyles.pressed]}>
                      <SymbolView
                        accessible={false}
                        pointerEvents="none"
                        name={isPasswordVisible
                          ? { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }
                          : { ios: 'eye', android: 'visibility', web: 'visibility' }}
                        size={22}
                        tintColor={colors.textSecondary}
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
              accessibilityState={{ disabled: isBusy, busy: isSubmitting }}
              disabled={isBusy}
              onPress={() => void submit()}
              style={({ pressed }) => [
                lectiioStyles.button,
                styles.submit,
                isBusy && lectiioStyles.pressed,
                pressed && lectiioStyles.pressed,
              ]}>
              {isSubmitting && <ActivityIndicator color={lectiioColors.white} />}
              <Text style={[lectiioStyles.buttonText, styles.submitText]}>
                {isSubmitting ? 'Iniciando sesión…' : 'Iniciar sesión'}
              </Text>
            </Pressable>
            {showSocialOptions && (
              <View style={styles.socialOptions}>
                {socialOptions.map(({ method, label }) => (
                  <Pressable
                    key={method}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isBusy, busy: activeMethod === method }}
                    disabled={isBusy}
                    onPress={() => void enterApp({ method })}
                    style={({ pressed }) => [
                      lectiioStyles.button,
                      styles.socialButton,
                      (pressed || isBusy) && lectiioStyles.pressed,
                    ]}>
                    {activeMethod === method && <ActivityIndicator color={colors.text} />}
                    <Text style={[lectiioStyles.buttonText, styles.socialButtonText]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createLoginStyles(colors: (typeof Colors)[keyof typeof Colors]) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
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
      backgroundColor: '#202C3F',
      paddingTop: 20,
      paddingBottom: 28,
      paddingHorizontal: 24,
      borderRadius: 30,
      overflow: 'hidden',
    },
    bannerStripe: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '44%',
      right: -80,
      transform: [{ skewX: '-17deg' }],
      backgroundColor: '#2999E6',
      backgroundImage: 'linear-gradient(150deg, #47BFFF 0%, #267EE5 52%, #3454C7 100%)',
    },
    brand: {
      alignSelf: 'flex-start',
      fontSize: 32,
      letterSpacing: -0.8,
    },
    illustration: {
      alignItems: 'center',
      marginTop: 6,
      transform: [{ rotate: '-8deg' }],
    },
    form: {
      backgroundColor: colors.backgroundElement,
      marginTop: -20,
      padding: 22,
      gap: 18,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 26,
    },
    title: {
      marginBottom: 2,
      color: colors.text,
      fontSize: 29,
      fontWeight: '800',
      letterSpacing: -0.6,
    },
    field: {
      gap: 7,
    },
    label: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '600',
    },
    input: {
      minHeight: 54,
      paddingHorizontal: 15,
      paddingVertical: 12,
      backgroundColor: colors.field,
      borderColor: colors.fieldBorder,
      borderWidth: 1,
      borderRadius: 15,
      color: colors.text,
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
      backgroundColor: colors.button,
      backgroundImage: colors.buttonGradient,
    },
    socialOptions: {
      gap: 10,
    },
    socialButton: {
      minHeight: 50,
      paddingVertical: 12,
      backgroundColor: colors.field,
      borderColor: colors.fieldBorder,
      borderWidth: 1,
    },
    socialButtonText: {
      flexShrink: 1,
      color: colors.text,
    },
    invalidInput: {
      borderColor: colors.error,
    },
    error: {
      color: colors.error,
      fontSize: 14,
      lineHeight: 20,
    },
    submitText: {
      flexShrink: 1,
      color: lectiioColors.white,
    },
  });
}

const loginStyles = {
  light: createLoginStyles(Colors.light),
  dark: createLoginStyles(Colors.dark),
};
