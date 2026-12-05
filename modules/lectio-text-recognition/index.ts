import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

interface TextRecognitionModule {
  recognizeText(uri: string): Promise<string>;
}

const nativeModule = Platform.OS === 'android' || Platform.OS === 'ios'
  ? requireOptionalNativeModule<TextRecognitionModule>('LectioTextRecognition')
  : null;

export const isTextRecognitionAvailable = nativeModule !== null;

export const textRecognitionUnavailableMessage = Platform.OS === 'web'
  ? 'En web puedes escribir o pegar la cita. La captura de texto está disponible en Android e iOS.'
  : 'Para capturar texto, instala una compilación de Lectiio con OCR. Esta función no está disponible en Expo Go.';

export async function recognizeQuote(uri: string): Promise<string> {
  if (!nativeModule) throw new Error(textRecognitionUnavailableMessage);
  const text = (await nativeModule.recognizeText(uri)).trim();
  if (!text) {
    throw new Error('No se encontró texto. Prueba otra foto con buena luz y las letras enfocadas.');
  }
  return text;
}
