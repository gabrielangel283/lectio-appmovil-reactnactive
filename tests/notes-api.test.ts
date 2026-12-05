import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const http = vi.hoisted(() => ({ post: vi.fn(), platform: { OS: 'android' } }));
vi.mock('@/api/client', () => ({ apiClient: { post: http.post } }));
vi.mock('react-native', () => ({ Platform: http.platform }));

import { createBookNote } from '@/api/notes';

class TestFormData {
  fields = new Map<string, unknown>();
  append(name: string, value: unknown) { this.fields.set(name, value); }
}

const quote = { user_book_id: 4, quote_text: 'Una cita en español: corazón.', comment: null, page_number: null };
const saved = { ...quote, id: 10, has_image: false, created_at: '2026-12-04' };

beforeEach(() => {
  http.platform.OS = 'android';
  http.post.mockReset().mockResolvedValue({ data: saved });
  vi.stubGlobal('FormData', TestFormData);
});
afterEach(() => vi.unstubAllGlobals());

test('guarda una cita sola en JSON con el token de la sesión', async () => {
  await expect(createBookNote(quote, null, 'test-token')).resolves.toEqual(saved);
  expect(http.post).toHaveBeenCalledWith('/notes/', quote, { headers: { Authorization: 'Bearer test-token' } });
});

test.each(['android', 'ios'])('envía cita, comentario, página e imagen en multipart en %s', async (platform) => {
  http.platform.OS = platform;
  await createBookNote({ ...quote, comment: 'Mi reflexión', page_number: 23 }, 'file:///nota.jpg', 'test-token');
  const [url, body, options] = http.post.mock.calls[0];
  expect(url).toBe('/notes/with-image');
  expect((body as TestFormData).fields).toEqual(new Map([
    ['user_book_id', '4'], ['quote_text', quote.quote_text], ['comment', 'Mi reflexión'], ['page_number', '23'],
    ['image', { uri: 'file:///nota.jpg', name: 'nota.jpg', type: 'image/jpeg' }],
  ] as [string, unknown][]));
  expect(options.headers.Authorization).toBe('Bearer test-token');
});

test('mantiene las notas de foto sin cita y omite los campos nulos', async () => {
  await createBookNote({ ...quote, quote_text: null }, 'file:///nota.jpg', 'test-token');
  const body = http.post.mock.calls[0][1] as TestFormData;
  expect([...body.fields.keys()]).toEqual(['user_book_id', 'image']);
});

test('conserva la cita escrita al adjuntar una imagen desde web', async () => {
  http.platform.OS = 'web';
  const blob = { type: 'image/jpeg' };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ blob: async () => blob }));
  await createBookNote(quote, 'blob:photo', 'test-token');
  const body = http.post.mock.calls[0][1] as TestFormData;
  expect(body.fields.get('quote_text')).toBe(quote.quote_text);
  expect(body.fields.get('image')).toBe(blob);
});
