import { AxiosError, AxiosHeaders, CanceledError, type AxiosAdapter } from 'axios';
import { expect, onTestFinished, test, vi } from 'vitest';

const device = vi.hoisted(() => ({
  platform: { OS: 'android' },
  getItemAsync: vi.fn<(key: string) => Promise<string | null>>(),
  setItemAsync: vi.fn<(key: string, value: string) => Promise<void>>(),
  deleteItemAsync: vi.fn<(key: string) => Promise<void>>(),
}));

vi.mock('react-native', () => ({ Platform: device.platform }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: device.getItemAsync,
  setItemAsync: device.setItemAsync,
  deleteItemAsync: device.deleteItemAsync,
}));

async function setup(platform: 'android' | 'web' = 'android') {
  // El cliente y el almacén de sesión tienen estado a nivel de módulo.
  vi.resetModules();
  device.platform.OS = platform;
  const state = {
    token: 'test-token' as string | null,
    sessionChanges: [] as (string | null)[],
    deleteError: null as Error | null,
  };
  device.getItemAsync.mockReset().mockImplementation(async (key) => {
    expect(key).toBe('access_token');
    return state.token;
  });
  device.setItemAsync.mockReset().mockImplementation(async (key, value) => {
    expect(key).toBe('access_token');
    state.token = value;
  });
  device.deleteItemAsync.mockReset().mockImplementation(async (key) => {
    expect(key).toBe('access_token');
    if (state.deleteError) throw state.deleteError;
    state.token = null;
  });

  const { apiClient } = await import('@/api/client');
  const { queryClient } = await import('@/api/query-client');
  const tokenStore = await import('@/auth/token-store');
  const unsubscribe = tokenStore.subscribeToSession((token) => state.sessionChanges.push(token));
  const clear = vi.spyOn(queryClient, 'clear');
  onTestFinished(() => {
    unsubscribe();
    clear.mockRestore();
    queryClient.clear();
  });

  apiClient.defaults.baseURL = 'https://api.example.test/api';
  apiClient.defaults.adapter = async () => { throw new Error('Falta simular la respuesta HTTP.'); };
  const { authenticate, authenticateGitHub, authenticateGoogle, logout, validateSession } = await import('@/api/auth');
  const { ApiError, getApiErrorMessage, normalizeApiError } = await import('@/api/errors');
  const { getBooksForUser } = await import('@/api/user');
  return {
    apiClient, queryClient, tokenStore, state, clear,
    authenticate, authenticateGitHub, authenticateGoogle, logout, validateSession,
    ApiError, getApiErrorMessage, normalizeApiError, getBooksForUser,
  };
}

function httpError(status: number, data: unknown = {}): AxiosAdapter {
  return async (config) => {
    throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, {}, {
      status, data, config, headers: {}, statusText: 'Error',
    });
  };
}

test('logout envía el token de la sesión y espera la confirmación del servidor', async () => {
  const { apiClient, logout } = await setup();
  apiClient.defaults.adapter = async (config) => {
    expect(config.url).toBe('/auth/logout');
    expect(config.method).toBe('post');
    expect(config.headers.get('Authorization')).toBe('Bearer test-token');
    return { status: 204, data: '', config, headers: {}, statusText: 'No Content' };
  };
  await logout('test-token');
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
});

test('logout permite reintentar tras fallos de red y mantiene la sesión', async () => {
  const { apiClient, logout, state } = await setup();
  apiClient.defaults.adapter = async (config) => {
    throw new AxiosError('Network Error', 'ERR_NETWORK', config, {});
  };
  await expect(logout('test-token')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  expect(state.token).toBe('test-token');
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
});

test('envía el Bearer guardado y conserva la respuesta exitosa', async () => {
  const { apiClient } = await setup();
  const response = await apiClient.get('/auth/me', { adapter: async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer test-token');
    return { status: 200, data: { id: 1 }, config, headers: {}, statusText: 'OK' };
  } });
  expect(response.data).toStrictEqual({ id: 1 });
});

test('estandariza los detalles de validación de FastAPI', async () => {
  const { apiClient, ApiError, getApiErrorMessage } = await setup();
  const details = [{ loc: ['body', 'email'], msg: 'Correo inválido' }, { msg: 'Campo requerido' }, null];
  const error: unknown = await apiClient.post('/books', {}, {
    adapter: httpError(422, { detail: details }),
  }).catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ code: 'VALIDATION_ERROR', status: 422, details });
  expect(getApiErrorMessage(error)).toBe('Correo inválido\nCampo requerido');
});

test('401 autenticados simultáneos limpian la sesión y la caché una sola vez', async () => {
  const { apiClient, queryClient, state, clear } = await setup();
  queryClient.setQueryData(['private-profile'], { name: 'Usuario' });
  queryClient.getMutationCache().build(queryClient, { mutationKey: ['private-edit'] });
  const results = await Promise.allSettled([
    apiClient.get('/auth/me', { adapter: httpError(401) }),
    apiClient.get('/sessions', { adapter: httpError(401) }),
  ]);
  for (const result of results) {
    expect(result).toMatchObject({ status: 'rejected', reason: { code: 'SESSION_EXPIRED', status: 401 } });
  }
  expect(state.token).toBe(null);
  expect(device.deleteItemAsync).toHaveBeenCalledTimes(1);
  expect(clear).toHaveBeenCalledTimes(1);
  expect(state.sessionChanges).toStrictEqual([null]);
  expect(queryClient.getQueryCache().getAll().length).toBe(0);
  expect(queryClient.getMutationCache().getAll().length).toBe(0);
});

test('401 de login conserva el mensaje y no cierra la sesión existente', async () => {
  const { apiClient, state } = await setup();
  const rejectLogin = httpError(401, { detail: 'Correo o contraseña incorrectos.' });
  await expect(apiClient.post('/auth/login', {}, {
    headers: { Authorization: 'Bearer old-token' },
    adapter: async (config) => {
      expect(config.headers.has('Authorization')).toBe(false);
      return rejectLogin(config);
    },
  })).rejects.toMatchObject({ code: 'UNAUTHORIZED', message: 'Correo o contraseña incorrectos.' });
  expect(state.token).toBe('test-token');
  expect(device.getItemAsync).not.toHaveBeenCalled();
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
  expect(state.sessionChanges).toStrictEqual([]);
});

test.each(['google', 'github'] as const)('el acceso con %s envía las credenciales sin Bearer previo', async (provider) => {
  const { apiClient, authenticateGoogle, authenticateGitHub, state } = await setup();
  const githubCredentials = { code: 'provider-code', redirect_uri: 'lectio://auth/github', code_verifier: 'a'.repeat(43) };
  const credentials = provider === 'google' ? { id_token: 'google-id-token' } : githubCredentials;
  const user = { id: 1, name: 'Ana', email: 'ana@example.com', daily_page_goal: 20 };
  const login = () => provider === 'google' ? authenticateGoogle('google-id-token') : authenticateGitHub(githubCredentials);
  apiClient.defaults.adapter = async (config) => {
    expect(config.url).toBe(`/auth/${provider}`);
    expect(config.method).toBe('post');
    expect(config.headers.has('Authorization')).toBe(false);
    expect(JSON.parse(config.data)).toStrictEqual(credentials);
    return { status: 200, data: { access_token: 'lectio-token', token_type: 'bearer', user }, config, headers: {}, statusText: 'OK' };
  };
  await expect(login()).resolves.toMatchObject({ access_token: 'lectio-token', user });

  apiClient.defaults.adapter = httpError(401, { detail: 'Credencial del proveedor inválida.' });
  await expect(login()).rejects.toMatchObject({ code: 'UNAUTHORIZED', message: 'Credencial del proveedor inválida.' });
  expect(state.token).toBe('test-token');
  expect(state.sessionChanges).toStrictEqual([]);
  expect(device.getItemAsync).not.toHaveBeenCalled();
  expect(device.setItemAsync).not.toHaveBeenCalled();
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
});

test('403 no elimina el token ni invalida la sesión', async () => {
  const { apiClient, state, clear } = await setup();
  await expect(apiClient.get('/books', { adapter: httpError(403) })).rejects.toMatchObject({
    code: 'FORBIDDEN', status: 403,
  });
  expect(state.token).toBe('test-token');
  expect(clear).not.toHaveBeenCalled();
  expect(state.sessionChanges).toStrictEqual([]);
});

test('un 401 tardío no elimina el token de una sesión nueva', async () => {
  const { apiClient, state } = await setup();
  await expect(apiClient.get('/auth/me', { adapter: async (config) => {
    state.token = 'new-token';
    return httpError(401)(config);
  } })).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  expect(state.token).toBe('new-token');
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
  expect(state.sessionChanges).toStrictEqual([]);
});

test('si falla el borrado, limpia la caché, invalida la sesión y no reutiliza el token rechazado', async () => {
  const { apiClient, state, clear } = await setup();
  state.deleteError = new Error('SecureStore unavailable');
  await expect(apiClient.get('/auth/me', { adapter: httpError(401) })).rejects.toMatchObject({
    code: 'SESSION_EXPIRED', status: 401,
  });
  expect(clear).toHaveBeenCalledTimes(1);
  expect(state.sessionChanges).toStrictEqual([null]);
  const adapter = vi.fn(async () => { throw new Error('No debe enviarse'); });
  await expect(apiClient.get('/auth/me', { adapter })).rejects.toMatchObject({
    code: 'SESSION_EXPIRED',
  });
  expect(adapter).not.toHaveBeenCalled();
});

test('no usa SecureStore en web', async () => {
  const { apiClient } = await setup('web');
  await expect(apiClient.get('/books', { adapter: httpError(500) })).rejects.toMatchObject({ code: 'SERVER_ERROR' });
  expect(device.getItemAsync).not.toHaveBeenCalled();
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
});

test('guardar la sesión persiste el token y notifica a la protección de rutas', async () => {
  const { tokenStore, state } = await setup();
  await tokenStore.saveAccessToken('new-token');
  expect(await tokenStore.getAccessToken()).toBe('new-token');
  expect(state.token).toBe('new-token');
  expect(state.sessionChanges).toStrictEqual(['new-token']);
});

test('web mantiene la sesión en memoria y un 401 la invalida sin SecureStore', async () => {
  const { tokenStore, apiClient, state } = await setup('web');
  await tokenStore.saveAccessToken('web-token');
  await expect(apiClient.get('/auth/me', { adapter: httpError(401) })).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  expect(await tokenStore.getAccessToken()).toBe(null);
  expect(device.getItemAsync).not.toHaveBeenCalled();
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
  expect(state.sessionChanges).toStrictEqual(['web-token', null]);
});

test('autentica con token y usuario y rechaza sesiones incompletas', async () => {
  const { apiClient, authenticate } = await setup();
  const user = { id: 1, name: 'Reader', email: 'reader@example.com', daily_page_goal: 20 };
  apiClient.defaults.adapter = async (config) => {
    expect(config.url).toBe('/auth/login');
    expect(config.headers.has('Authorization')).toBe(false);
    expect(JSON.parse(config.data)).toStrictEqual({ email: 'test@example.test', password: 'test-password' });
    return { status: 200, data: { access_token: 'valid-token', user }, config, headers: {}, statusText: 'OK' };
  };
  expect(await authenticate({ email: 'test@example.test', password: 'test-password' })).toStrictEqual({
    access_token: 'valid-token', user,
  });
  for (const data of [{}, { user }, { access_token: 'valid-token' }, { access_token: 'valid-token', user: null }]) {
    apiClient.defaults.adapter = async (config) => ({
      status: 200, data, config, headers: {}, statusText: 'OK',
    });
    await expect(authenticate({ email: 'test@example.test', password: 'test-password' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  }
});

test('valida la sesión guardada con el backend antes de habilitar rutas privadas', async () => {
  const { apiClient, validateSession } = await setup();
  const user = { id: 1, name: 'Reader', email: 'reader@example.com', daily_page_goal: 20 };
  apiClient.defaults.adapter = async (config) => {
    expect(config.url).toBe('/auth/me');
    expect(config.headers.get('Authorization')).toBe('Bearer test-token');
    return { status: 200, data: user, config, headers: {}, statusText: 'OK' };
  };
  expect(await validateSession('test-token', new AbortController().signal)).toStrictEqual(user);
  apiClient.defaults.adapter = httpError(401);
  await expect(validateSession('test-token', new AbortController().signal)).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
});

test('un 401 sin token conserva UNAUTHORIZED y no dispara un cierre de sesión', async () => {
  const { apiClient, state } = await setup();
  state.token = null;
  await expect(apiClient.get('/auth/me', { adapter: httpError(401) })).rejects.toMatchObject({
    code: 'UNAUTHORIZED', status: 401,
  });
  expect(device.deleteItemAsync).not.toHaveBeenCalled();
  expect(state.sessionChanges).toStrictEqual([]);
});

test('permite usar el token de una sesión nueva después de un cierre de sesión', async () => {
  const { apiClient, state } = await setup();
  await expect(apiClient.get('/auth/me', { adapter: httpError(401) })).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  state.token = 'new-token';
  const response = await apiClient.get('/auth/me', { adapter: async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer new-token');
    return { status: 200, data: { id: 2 }, config, headers: {}, statusText: 'OK' };
  } });
  expect(response.data).toStrictEqual({ id: 2 });
  expect(state.token).toBe('new-token');
});

test('distingue timeout y fallos de red, y mantiene los reintentos transitorios', async () => {
  const { apiClient, queryClient, ApiError } = await setup();
  for (const [axiosCode, code] of [['ECONNABORTED', 'TIMEOUT'], ['ETIMEDOUT', 'TIMEOUT'], ['ERR_NETWORK', 'NETWORK_ERROR']]) {
    await expect(apiClient.get('/books', { adapter: async (config) => {
      throw new AxiosError('Transport failure', axiosCode, config, {});
    } })).rejects.toMatchObject({ code });
  }
  const retry = queryClient.getDefaultOptions().queries?.retry;
  if (typeof retry !== 'function') throw new Error('Falta la política de reintentos.');
  for (const code of ['TIMEOUT', 'NETWORK_ERROR'] as const) {
    expect(retry(0, new ApiError('Error', code))).toBe(true);
    expect(retry(1, new ApiError('Error', code))).toBe(false);
  }
  expect(retry(0, new ApiError('Error', 'SERVER_ERROR', 503))).toBe(true);
  expect(retry(0, new ApiError('Error', 'SESSION_EXPIRED', 401))).toBe(false);
  expect(retry(0, new ApiError('Error', 'VALIDATION_ERROR', 422))).toBe(false);
});

test('conserva las cancelaciones originales', async () => {
  const { apiClient, queryClient, clear } = await setup();
  const cancellation = new CanceledError('Canceled');
  await expect(apiClient.get('/books', { adapter: async () => { throw cancellation; } })).rejects.toBe(cancellation);
  const retry = queryClient.getDefaultOptions().queries?.retry;
  if (typeof retry !== 'function') throw new Error('Falta la política de reintentos.');
  expect(retry(0, cancellation)).toBe(false);
  expect(clear).not.toHaveBeenCalled();
});

test('una URL ausente se informa como error de configuración', async () => {
  const { apiClient } = await setup();
  apiClient.defaults.baseURL = undefined;
  await expect(apiClient.get('/books')).rejects.toMatchObject({ code: 'CONFIGURATION_ERROR' });
  expect(device.getItemAsync).not.toHaveBeenCalled();
});

test('lista los libros del usuario con Bearer, filtro y señal de cancelación', async () => {
  const { apiClient, getBooksForUser } = await setup();
  const controller = new AbortController();
  const library = [{ id: 10, book: { id: 20, title: 'Libro de prueba' }, status: 'reading' }];
  apiClient.defaults.adapter = async (config) => {
    expect(config.url).toBe('/users/7/books');
    expect(config.headers.get('Authorization')).toBe('Bearer test-token');
    expect(config.params).toStrictEqual({ status: 'reading' });
    expect(config.signal).toBe(controller.signal);
    return { status: 200, data: library, config, headers: {}, statusText: 'OK' };
  };

  expect(await getBooksForUser(7, 'reading', controller.signal)).toStrictEqual(library);
});

test('permite consultar la biblioteca sin filtro y devuelve una lista vacía', async () => {
  const { apiClient, getBooksForUser } = await setup();
  apiClient.defaults.adapter = async (config) => {
    expect(config.url).toBe('/users/7/books');
    expect(config.params).toBe(undefined);
    return { status: 200, data: [], config, headers: {}, statusText: 'OK' };
  };

  expect(await getBooksForUser(7)).toStrictEqual([]);
});

test('rechaza IDs de usuario inválidos antes de consultar la API', async () => {
  const { getBooksForUser } = await setup();
  for (const userId of [undefined, null, 0, -1, 1.5, NaN, Infinity, 2147483648]) {
    // Simula entradas de JavaScript fuera del contrato de TypeScript.
    await expect(getBooksForUser(userId as number)).rejects.toThrow('Introduce un ID de usuario válido.');
  }
  expect(device.getItemAsync).not.toHaveBeenCalled();
});

test('propaga el 404 de una biblioteca ajena sin cerrar la sesión', async () => {
  const { apiClient, state, getBooksForUser, ApiError, clear } = await setup();
  apiClient.defaults.adapter = httpError(404, { detail: 'Usuario no encontrado.' });

  const error: unknown = await getBooksForUser(2).catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 404 });
  expect(state.token).toBe('test-token');
  expect(clear).not.toHaveBeenCalled();
});

test('cancela la consulta de biblioteca antes de enviar una petición abortada', async () => {
  const { apiClient, getBooksForUser } = await setup();
  const controller = new AbortController();
  controller.abort();
  let requests = 0;
  apiClient.defaults.adapter = async () => { requests++; throw new Error('No debe enviarse'); };

  await expect(getBooksForUser(7, undefined, controller.signal)).rejects.toBeInstanceOf(CanceledError);
  expect(requests).toBe(0);
});

test('normaliza cuerpos inesperados y mensajes de error sin exponer el cuerpo completo', async () => {
  const { normalizeApiError, getApiErrorMessage } = await setup();
  for (const data of [null, '<html>Server error</html>', { detail: [null, { msg: 1 }] }]) {
    const error = normalizeApiError(new AxiosError('Request failed', undefined, undefined, {}, {
      status: 422, data, headers: {}, config: { headers: new AxiosHeaders() }, statusText: 'Error',
    }));
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Revisa los datos enviados.');
  }
  expect(getApiErrorMessage(new Error('Mensaje local'))).toBe('Mensaje local');
  expect(normalizeApiError(null).code).toBe('UNKNOWN_ERROR');
});
