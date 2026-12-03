const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const filename = path.resolve(__dirname, '../src/schemas/login.ts');
const schemaModule = new Module(filename, module);
schemaModule.filename = filename;
schemaModule.paths = Module._nodeModulePaths(path.dirname(filename));
schemaModule._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  fileName: filename,
}).outputText, filename);
const { loginSchema } = schemaModule.exports;

test('acepta credenciales y recorta únicamente los espacios del correo', () => {
  const result = loginSchema.parse({ email: '  reader@example.com  ', password: '  contraseña  ' });
  assert.deepEqual(result, { email: 'reader@example.com', password: '  contraseña  ' });
});

test('informa ambos campos obligatorios', () => {
  const result = loginSchema.safeParse({ email: '   ', password: '' });
  assert.equal(result.success, false);
  assert.deepEqual(result.error.issues.map((issue) => [issue.path[0], issue.message]), [
    ['email', 'Ingresa tu correo electrónico.'],
    ['password', 'Ingresa tu contraseña.'],
  ]);
});

test('rechaza correos mal formados', () => {
  for (const email of ['reader', 'reader@', '@example.com', 'reader@example', 'reader name@example.com']) {
    const result = loginSchema.safeParse({ email, password: 'password' });
    assert.equal(result.success, false, email);
    assert.equal(result.error.issues[0].path[0], 'email');
  }
});

test('no impone la longitud mínima de registro a usuarios existentes', () => {
  assert.equal(loginSchema.safeParse({ email: 'reader@example.com', password: 'a' }).success, true);
});

test('respeta el máximo de 72 bytes tanto en ASCII como en Unicode', () => {
  for (const [character, allowedCount] of [['a', 72], ['é', 36], ['€', 24], ['😀', 18]]) {
    assert.equal(loginSchema.safeParse({
      email: 'reader@example.com', password: character.repeat(allowedCount),
    }).success, true);
    const result = loginSchema.safeParse({
      email: 'reader@example.com', password: character.repeat(allowedCount + 1),
    });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0].path[0], 'password');
  }
});

test('rechaza campos ausentes o de tipos incorrectos sin lanzar excepciones', () => {
  for (const input of [null, {}, { email: null, password: 123 }, { email: 'reader@example.com' }]) {
    assert.equal(loginSchema.safeParse(input).success, false);
  }
});
