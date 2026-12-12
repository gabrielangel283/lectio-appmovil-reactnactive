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

test.each(['android', 'ios'])('recompone los renglones del OCR en %s', async (platform) => {
  ocr.platform.OS = platform;
  ocr.recognizeText.mockResolvedValue('  El impe-\r\nrialismo ocupaba\r\nla región.\r\n \r\nPárrafo nuevo. \r\n');
  const { isTextRecognitionAvailable, recognizeQuote } = await import('../modules/lectio-text-recognition');
  expect(isTextRecognitionAvailable).toBe(true);
  expect(await recognizeQuote('file:///pagina.jpg')).toBe('El imperialismo ocupaba la región.\n\nPárrafo nuevo.');
  expect(ocr.recognizeText).toHaveBeenCalledWith('file:///pagina.jpg');
});

test('mantiene los diálogos, las notas al pie y el número de página en renglones propios', async () => {
  ocr.recognizeText.mockResolvedValue('Miró hacia afuera.\n—¿Lo viste?\n—Sí, desde\nla ventana.\n* Nota al pie en\ndos líneas.\n197\nOtra página.');
  const { recognizeQuote } = await import('../modules/lectio-text-recognition');
  await expect(recognizeQuote('file:///pagina.jpg')).resolves.toBe(
    'Miró hacia afuera.\n—¿Lo viste?\n—Sí, desde la ventana.\n* Nota al pie en dos líneas.\n197\nOtra página.',
  );
});

test.each([
  ['obra teórico-práctica\nde 1916', 'obra teórico-práctica de 1916'],
  ['parte I-\nIntroducción', 'parte I- Introducción'],
  ['la pala-\n\ncontinúa', 'la pala-\n\ncontinúa'],
  ['experiencia —\ncomo decía', 'experiencia — como decía'],
  ['hispano\u2010\namericano', 'hispanoamericano'],
  ['pingüi\u00ad\nno', 'pingüino'],
])('limpia %j y conserva los guiones que no son cortes de palabra', async (rawText, expected) => {
  ocr.recognizeText.mockResolvedValue(rawText);
  const { recognizeQuote } = await import('../modules/lectio-text-recognition');
  await expect(recognizeQuote('file:///pagina.jpg')).resolves.toBe(expected);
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
