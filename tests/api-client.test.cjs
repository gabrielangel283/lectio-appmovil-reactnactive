const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { AxiosError, CanceledError } = require('axios');
const ts = require('typescript');

// Ejecutar el cliente real en Node, reemplazando únicamente las APIs del dispositivo.
function setup(t, platform = 'android') {
  const state = { token: 'test-token', reads: 0, deletes: 0, clears: 0, sessionChanges: [], deleteError: null };
  const mocks = {
    'react-native': { Platform: { OS: platform } },
    'expo-secure-store': {
      getItemAsync: async (key) => {
        assert.equal(key, 'access_token');
        state.reads++;
        return state.token;
      },
      setItemAsync: async (key, value) => {
        assert.equal(key, 'access_token');
        state.token = value;
      },
      deleteItemAsync: async (key) => {
        assert.equal(key, 'access_token');
        state.deletes++;
        if (state.deleteError) throw state.deleteError;
        state.token = null;
      },
    },
  };
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const mod = new Module(filename, module);
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    const nativeRequire = mod.require.bind(mod);
    mod.require = (id) => {
      if (mocks[id]) return mocks[id];
      return id.startsWith('.')
        ? load(path.resolve(path.dirname(filename), `${id}.ts`))
        : nativeRequire(id);
    };
    cache.set(filename, mod);
    const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      fileName: filename,
    });
    mod._compile(compiled.outputText, filename);
    return mod.exports;
  }
  const api = (name) => load(path.resolve(__dirname, `../src/api/${name}.ts`));
  const { apiClient } = api('client');
  const { queryClient } = api('query-client');
  const tokenStore = load(path.resolve(__dirname, '../src/auth/token-store.ts'));
  t.after(tokenStore.subscribeToSession((token) => state.sessionChanges.push(token)));
  const clear = queryClient.clear.bind(queryClient);
  queryClient.clear = () => { state.clears++; clear(); };
  t.after(clear);
  apiClient.defaults.baseURL = 'https://api.example.test/api/v1';
  return { state, apiClient, queryClient, tokenStore, ...api('auth'), ...api('errors'), ...api('user') };
}

function httpError(status, data = {}) {
  return async (config) => {
    throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, {}, {
      status, data, config, headers: {}, statusText: 'Error',
    });
  };
}

test('envía el Bearer guardado y conserva la respuesta exitosa', async (t) => {
  const { apiClient } = setup(t);
  const response = await apiClient.get('/auth/me', { adapter: async (config) => {
    assert.equal(config.headers.get('Authorization'), 'Bearer test-token');
    return { status: 200, data: { id: 1 }, config, headers: {}, statusText: 'OK' };
  } });
  assert.deepEqual(response.data, { id: 1 });
});

test('estandariza los detalles de validación de FastAPI', async (t) => {
  const { apiClient, ApiError, getApiErrorMessage } = setup(t);
  const details = [{ loc: ['body', 'email'], msg: 'Correo inválido' }, { msg: 'Campo requerido' }, null];
  await assert.rejects(apiClient.post('/books', {}, {
    adapter: httpError(422, { detail: details }),
  }), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.equal(error.status, 422);
    assert.deepEqual(error.details, details);
    assert.equal(getApiErrorMessage(error), 'Correo inválido\nCampo requerido');
    return true;
  });
});

test('401 autenticados simultáneos limpian la sesión y la caché una sola vez', async (t) => {
  const { apiClient, queryClient, state } = setup(t);
  queryClient.setQueryData(['private-profile'], { name: 'Usuario' });
  queryClient.getMutationCache().build(queryClient, { mutationKey: ['private-edit'] });
  const results = await Promise.allSettled([
    apiClient.get('/auth/me', { adapter: httpError(401) }),
    apiClient.get('/sessions', { adapter: httpError(401) }),
  ]);
  for (const result of results) {
    assert.equal(result.status, 'rejected');
    assert.equal(result.reason.code, 'SESSION_EXPIRED');
    assert.equal(result.reason.status, 401);
  }
  assert.equal(state.token, null);
  assert.equal(state.deletes, 1);
  assert.equal(state.clears, 1);
  assert.deepEqual(state.sessionChanges, [null]);
  assert.equal(queryClient.getQueryCache().getAll().length, 0);
  assert.equal(queryClient.getMutationCache().getAll().length, 0);
});

test('401 de login conserva el mensaje y no cierra la sesión existente', async (t) => {
  const { apiClient, state } = setup(t);
  const rejectLogin = httpError(401, { detail: 'Correo o contraseña incorrectos.' });
  await assert.rejects(apiClient.post('/auth/login', {}, {
    headers: { Authorization: 'Bearer old-token' },
    adapter: async (config) => {
      assert.equal(config.headers.has('Authorization'), false);
      return rejectLogin(config);
    },
  }), { code: 'UNAUTHORIZED', message: 'Correo o contraseña incorrectos.' });
  assert.equal(state.token, 'test-token');
  assert.equal(state.reads, 0);
  assert.equal(state.deletes, 0);
  assert.deepEqual(state.sessionChanges, []);
});

test('403 no elimina el token ni invalida la sesión', async (t) => {
  const { apiClient, state } = setup(t);
  await assert.rejects(apiClient.get('/books', { adapter: httpError(403) }), {
    code: 'FORBIDDEN', status: 403,
  });
  assert.equal(state.token, 'test-token');
  assert.equal(state.clears, 0);
  assert.deepEqual(state.sessionChanges, []);
});

test('un 401 tardío no elimina el token de una sesión nueva', async (t) => {
  const { apiClient, state } = setup(t);
  await assert.rejects(apiClient.get('/auth/me', { adapter: async (config) => {
    state.token = 'new-token';
    return httpError(401)(config);
  } }), { code: 'SESSION_EXPIRED' });
  assert.equal(state.token, 'new-token');
  assert.equal(state.deletes, 0);
  assert.deepEqual(state.sessionChanges, []);
});

test('si falla el borrado, limpia la caché, invalida la sesión y no reutiliza el token rechazado', async (t) => {
  const { apiClient, state } = setup(t);
  state.deleteError = new Error('SecureStore unavailable');
  await assert.rejects(apiClient.get('/auth/me', { adapter: httpError(401) }), {
    code: 'SESSION_EXPIRED', status: 401,
  });
  assert.equal(state.clears, 1);
  assert.deepEqual(state.sessionChanges, [null]);
  let sent = false;
  await assert.rejects(apiClient.get('/auth/me', { adapter: async () => { sent = true; } }), {
    code: 'SESSION_EXPIRED',
  });
  assert.equal(sent, false);
});

test('no usa SecureStore en web', async (t) => {
  const { apiClient, state } = setup(t, 'web');
  await assert.rejects(apiClient.get('/books', { adapter: httpError(500) }), { code: 'SERVER_ERROR' });
  assert.equal(state.reads, 0);
  assert.equal(state.deletes, 0);
});

test('guardar la sesión persiste el token y notifica a la protección de rutas', async (t) => {
  const { tokenStore, state } = setup(t);
  await tokenStore.saveAccessToken('new-token');
  assert.equal(await tokenStore.getAccessToken(), 'new-token');
  assert.equal(state.token, 'new-token');
  assert.deepEqual(state.sessionChanges, ['new-token']);
});

test('web mantiene la sesión en memoria y un 401 la invalida sin SecureStore', async (t) => {
  const { tokenStore, apiClient, state } = setup(t, 'web');
  await tokenStore.saveAccessToken('web-token');
  await assert.rejects(apiClient.get('/auth/me', { adapter: httpError(401) }), { code: 'SESSION_EXPIRED' });
  assert.equal(await tokenStore.getAccessToken(), null);
  assert.equal(state.reads, 0);
  assert.equal(state.deletes, 0);
  assert.deepEqual(state.sessionChanges, ['web-token', null]);
});

test('autentica con token y usuario y rechaza sesiones incompletas', async (t) => {
  const { apiClient, authenticate } = setup(t);
  const user = { id: 1, name: 'Reader', email: 'reader@example.com', daily_page_goal: 20 };
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/auth/login');
    assert.equal(config.headers.has('Authorization'), false);
    assert.deepEqual(JSON.parse(config.data), { email: 'test@example.test', password: 'test-password' });
    return { status: 200, data: { access_token: 'valid-token', user }, config, headers: {}, statusText: 'OK' };
  };
  assert.deepEqual(await authenticate({ email: 'test@example.test', password: 'test-password' }), {
    access_token: 'valid-token', user,
  });
  for (const data of [{}, { user }, { access_token: 'valid-token' }, { access_token: 'valid-token', user: null }]) {
    apiClient.defaults.adapter = async (config) => ({
      status: 200, data, config, headers: {}, statusText: 'OK',
    });
    await assert.rejects(authenticate({ email: 'test@example.test', password: 'test-password' }), {
      code: 'UNAUTHORIZED',
    });
  }
});

test('valida la sesión guardada con el backend antes de habilitar rutas privadas', async (t) => {
  const { apiClient, validateSession } = setup(t);
  const user = { id: 1, name: 'Reader', email: 'reader@example.com', daily_page_goal: 20 };
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/auth/me');
    assert.equal(config.headers.get('Authorization'), 'Bearer test-token');
    return { status: 200, data: user, config, headers: {}, statusText: 'OK' };
  };
  assert.deepEqual(await validateSession('test-token', new AbortController().signal), user);
  apiClient.defaults.adapter = httpError(401);
  await assert.rejects(validateSession('test-token', new AbortController().signal), { code: 'SESSION_EXPIRED' });
});

test('un 401 sin token conserva UNAUTHORIZED y no dispara un cierre de sesión', async (t) => {
  const { apiClient, state } = setup(t);
  state.token = null;
  await assert.rejects(apiClient.get('/auth/me', { adapter: httpError(401) }), {
    code: 'UNAUTHORIZED', status: 401,
  });
  assert.equal(state.deletes, 0);
  assert.deepEqual(state.sessionChanges, []);
});

test('permite usar el token de una sesión nueva después de un cierre de sesión', async (t) => {
  const { apiClient, state } = setup(t);
  await assert.rejects(apiClient.get('/auth/me', { adapter: httpError(401) }), { code: 'SESSION_EXPIRED' });
  state.token = 'new-token';
  const response = await apiClient.get('/auth/me', { adapter: async (config) => {
    assert.equal(config.headers.get('Authorization'), 'Bearer new-token');
    return { status: 200, data: { id: 2 }, config, headers: {}, statusText: 'OK' };
  } });
  assert.deepEqual(response.data, { id: 2 });
  assert.equal(state.token, 'new-token');
});

test('distingue timeout y fallos de red, y mantiene los reintentos transitorios', async (t) => {
  const { apiClient, queryClient, ApiError } = setup(t);
  for (const [axiosCode, code] of [['ECONNABORTED', 'TIMEOUT'], ['ETIMEDOUT', 'TIMEOUT'], ['ERR_NETWORK', 'NETWORK_ERROR']]) {
    await assert.rejects(apiClient.get('/books', { adapter: async (config) => {
      throw new AxiosError('Transport failure', axiosCode, config, {});
    } }), { code });
  }
  const retry = queryClient.getDefaultOptions().queries.retry;
  for (const code of ['TIMEOUT', 'NETWORK_ERROR']) {
    assert.equal(retry(0, new ApiError('Error', code)), true);
    assert.equal(retry(1, new ApiError('Error', code)), false);
  }
  assert.equal(retry(0, new ApiError('Error', 'SERVER_ERROR', 503)), true);
  assert.equal(retry(0, new ApiError('Error', 'SESSION_EXPIRED', 401)), false);
  assert.equal(retry(0, new ApiError('Error', 'VALIDATION_ERROR', 422)), false);
});

test('conserva las cancelaciones originales', async (t) => {
  const { apiClient, queryClient, state } = setup(t);
  const cancellation = new CanceledError('Canceled');
  await assert.rejects(apiClient.get('/books', { adapter: async () => { throw cancellation; } }),
    (error) => error === cancellation);
  assert.equal(queryClient.getDefaultOptions().queries.retry(0, cancellation), false);
  assert.equal(state.clears, 0);
});

test('una URL ausente se informa como error de configuración', async (t) => {
  const { apiClient, state } = setup(t);
  apiClient.defaults.baseURL = undefined;
  await assert.rejects(apiClient.get('/books'), { code: 'CONFIGURATION_ERROR' });
  assert.equal(state.reads, 0);
});

test('lista los libros del usuario con Bearer, filtro y señal de cancelación', async (t) => {
  const { apiClient, getBooksForUser } = setup(t);
  const controller = new AbortController();
  const library = [{ id: 10, book: { id: 20, title: 'Libro de prueba' }, status: 'reading' }];
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/users/7/books');
    assert.equal(config.headers.get('Authorization'), 'Bearer test-token');
    assert.deepEqual(config.params, { status: 'reading' });
    assert.equal(config.signal, controller.signal);
    return { status: 200, data: library, config, headers: {}, statusText: 'OK' };
  };

  assert.deepEqual(await getBooksForUser(7, 'reading', controller.signal), library);
});

test('permite consultar la biblioteca sin filtro y devuelve una lista vacía', async (t) => {
  const { apiClient, getBooksForUser } = setup(t);
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/users/7/books');
    assert.equal(config.params, undefined);
    return { status: 200, data: [], config, headers: {}, statusText: 'OK' };
  };

  assert.deepEqual(await getBooksForUser(7), []);
});

test('rechaza IDs de usuario inválidos antes de consultar la API', async (t) => {
  const { state, getBooksForUser } = setup(t);
  for (const userId of [undefined, null, 0, -1, 1.5, NaN, Infinity, 2147483648]) {
    await assert.rejects(getBooksForUser(userId), { message: 'Introduce un ID de usuario válido.' });
  }
  assert.equal(state.reads, 0);
});

test('propaga el 404 de una biblioteca ajena sin cerrar la sesión', async (t) => {
  const { apiClient, state, getBooksForUser, ApiError } = setup(t);
  apiClient.defaults.adapter = httpError(404, { detail: 'Usuario no encontrado.' });

  await assert.rejects(getBooksForUser(2), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 404);
    return true;
  });
  assert.equal(state.token, 'test-token');
  assert.equal(state.clears, 0);
});

test('cancela la consulta de biblioteca antes de enviar una petición abortada', async (t) => {
  const { apiClient, getBooksForUser } = setup(t);
  const controller = new AbortController();
  controller.abort();
  let requests = 0;
  apiClient.defaults.adapter = async () => { requests++; throw new Error('No debe enviarse'); };

  await assert.rejects(getBooksForUser(7, undefined, controller.signal), CanceledError);
  assert.equal(requests, 0);
});

test('normaliza cuerpos inesperados y mensajes de error sin exponer el cuerpo completo', (t) => {
  const { normalizeApiError, getApiErrorMessage } = setup(t);
  for (const data of [null, '<html>Server error</html>', { detail: [null, { msg: 1 }] }]) {
    const error = normalizeApiError(new AxiosError('Request failed', undefined, undefined, {}, {
      status: 422, data, headers: {}, config: {}, statusText: 'Error',
    }));
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.equal(error.message, 'Revisa los datos enviados.');
  }
  assert.equal(getApiErrorMessage(new Error('Mensaje local')), 'Mensaje local');
  assert.equal(normalizeApiError(null).code, 'UNKNOWN_ERROR');
});
