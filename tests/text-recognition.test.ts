import { beforeEach, expect, test, vi } from 'vitest';

const ocr = vi.hoisted(() => ({
  platform: { OS: 'android' },
  requireModule: vi.fn(),
  recognizeText: vi.fn(),
}));
vi.mock('expo', () => ({ requireOptionalNativeModule: ocr.requireModule }));
vi.mock('react-native', () => ({ Platform: ocr.platform }));

beforeEach(() => {
  vi.resetModules();
  ocr.platform.OS = 'android';
  ocr.recognizeText.mockReset();
  ocr.requireModule.mockReset().mockReturnValue({ recognizeText: ocr.recognizeText });
});

test.each(['android', 'ios'])('reconoce el texto original en %s y conserva tildes y saltos', async (platform) => {
  ocr.platform.OS = platform;
  ocr.recognizeText.mockResolvedValue('  Una frase: corazón.\nOtra línea. \n');
  const { isTextRecognitionAvailable, recognizeQuote } = await import('../modules/lectio-text-recognition');
  expect(isTextRecognitionAvailable).toBe(true);
  expect(await recognizeQuote('file:///pagina.jpg')).toBe('Una frase: corazón.\nOtra línea.');
  expect(ocr.recognizeText).toHaveBeenCalledWith('file:///pagina.jpg');
});

test('rechaza una foto sin texto y permite reintentar', async () => {
  ocr.recognizeText.mockResolvedValueOnce(' \n ').mockResolvedValueOnce('Texto legible');
  const { recognizeQuote } = await import('../modules/lectio-text-recognition');
  await expect(recognizeQuote('file:///pagina.jpg')).rejects.toThrow('No se encontró texto');
  await expect(recognizeQuote('file:///otra.jpg')).resolves.toBe('Texto legible');
});

test('la ausencia del módulo en Expo Go no impide importar el formulario', async () => {
  ocr.requireModule.mockReturnValue(null);
  const { isTextRecognitionAvailable, recognizeQuote } = await import('../modules/lectio-text-recognition');
  expect(isTextRecognitionAvailable).toBe(false);
  await expect(recognizeQuote('file:///pagina.jpg')).rejects.toThrow('compilación de Lectiio');
  expect(ocr.recognizeText).not.toHaveBeenCalled();
});

test('web no intenta cargar el módulo nativo y ofrece entrada manual', async () => {
  ocr.platform.OS = 'web';
  const { isTextRecognitionAvailable, textRecognitionUnavailableMessage } = await import('../modules/lectio-text-recognition');
  expect(isTextRecognitionAvailable).toBe(false);
  expect(ocr.requireModule).not.toHaveBeenCalled();
  expect(textRecognitionUnavailableMessage).toContain('escribir o pegar');
});

test('un fallo nativo permite un nuevo intento de reconocimiento', async () => {
  ocr.recognizeText.mockRejectedValueOnce(new Error('No se pudo leer la foto')).mockResolvedValueOnce('Cita recuperada');
  const { recognizeQuote } = await import('../modules/lectio-text-recognition');
  await expect(recognizeQuote('file:///pagina.jpg')).rejects.toThrow('No se pudo leer la foto');
  await expect(recognizeQuote('file:///otra.jpg')).resolves.toBe('Cita recuperada');
});
