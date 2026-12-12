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

const startsNewLine = /^(?:—|[–•*†‡-]\s+|\[\d+\](?:\s|$))/u;
const pageNumber = /^\p{Nd}+$/u;
const endsWithCut = /\p{Ll}\p{M}*[-\u00ad\u2010]$/u;

function reflowRecognizedText(text: string): string {
  let result = '';
  let previousLine = '';
  for (const rawLine of text.split(/\r\n?|\n/)) {
    const line = rawLine.trim();
    if (!line) {
      previousLine = '';
      continue;
    }

    if (!result) {
      result = line;
    } else if (!previousLine) {
      result += `\n\n${line}`;
    } else if (startsNewLine.test(line) || pageNumber.test(line) || pageNumber.test(previousLine)) {
      result += `\n${line}`;
    } else if (endsWithCut.test(previousLine) && /^\p{Ll}/u.test(line)) {
      result = result.slice(0, -1) + line;
    } else {
      result += ` ${line}`;
    }
    previousLine = line;
  }
  return result;
}

export async function recognizeQuote(uri: string): Promise<string> {
  if (!nativeModule) throw new Error(textRecognitionUnavailableMessage);
  const text = reflowRecognizedText(await nativeModule.recognizeText(uri));
  if (!text) {
    throw new Error('No se encontró texto. Prueba otra foto con buena luz y las letras enfocadas.');
  }
  return text;
}
