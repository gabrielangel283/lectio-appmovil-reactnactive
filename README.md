# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Navegación interna

El flujo sin sesión es bienvenida (`/`) → login (`/login`). El login llama a
`POST /api/auth/login`; al recibir y guardar un token válido se habilita Inicio (`/inicio`).
Al abrir la app se restaura el token y se verifica con `GET /api/auth/me` antes de
mostrar las rutas privadas. Mientras se verifica se muestra una pantalla de carga.
Si la sesión guardada es válida, se entra directamente a Inicio sin pasar por bienvenida ni login.

`src/app/` contiene únicamente rutas y layouts. Las interfaces están en `src/screens/`;
los archivos de ruta reexportan su pantalla correspondiente. Las cuatro secciones comparten
una barra inferior:

| Ruta | Archivo de ruta | Interfaz |
| --- | --- | --- |
| `/` | `src/app/index.tsx` | `src/screens/welcome-screen.tsx` |
| `/login` | `src/app/login.tsx` | `src/screens/login-screen.tsx` |
| `/inicio` | `src/app/(app)/(tabs)/inicio.tsx` | `src/screens/home-screen.tsx` |
| `/biblioteca` | `src/app/(app)/(tabs)/biblioteca.tsx` | `src/screens/library-screen.tsx` |
| `/estadisticas` | `src/app/(app)/(tabs)/estadisticas.tsx` | `src/screens/statistics-screen.tsx` |
| `/perfil` | `src/app/(app)/(tabs)/perfil.tsx` | `src/screens/profile-screen.tsx` |

La estructura del router es:

```text
src/app/
├── _layout.tsx              # Stack raíz: index → login → (app)
├── index.tsx               # Bienvenida
├── login.tsx
└── (app)/                  # Todas las rutas de este grupo requieren sesión
    ├── _layout.tsx         # Stack privado: (tabs) y pantallas hijas
    ├── explore.tsx         # Compatibilidad: redirige a /biblioteca
    └── (tabs)/             # Solo las cuatro pantallas principales
        ├── _layout.tsx
        ├── inicio.tsx
        ├── biblioteca.tsx
        ├── estadisticas.tsx
        └── perfil.tsx
```

`src/app/_layout.tsx` registra primero `index`, después `login` y finalmente `(app)`.
Usa `Stack.Protected` para permitir bienvenida y login solo sin sesión y proteger todo `(app)`,
incluyendo cualquier futura pantalla hija. Los enlaces directos a rutas privadas sin sesión
llevan a bienvenida, que continúa a `/login` al terminar su animación. Al cerrar o invalidar
la sesión, las rutas privadas salen del historial y no se pueden recuperar con Atrás.

`src/app/(app)/_layout.tsx` contiene el Stack privado y define `(tabs)` como su entrada inicial.
La navegación entre las cuatro secciones está en `src/app/(app)/(tabs)/_layout.tsx`.
`src/constants/main-sections.ts` centraliza sus nombres e iconos provisionales. Las interfaces
usan `src/components/section-screen.tsx`, que puedes reemplazar con su contenido definitivo.
La barra inferior solo aparece dentro de estas cuatro secciones. La ruta anterior `/explore`
redirige a Biblioteca. El botón Atrás de Android vuelve a Inicio desde las otras pestañas.

### Añadir pantallas hijas sin barra inferior

Los detalles y formularios deben estar dentro de `(app)`, fuera de `(tabs)`, agrupados por
funcionalidad. Por ejemplo, un futuro detalle de libro puede tener su ruta en
`src/app/(app)/biblioteca/[id].tsx` y su interfaz en `src/screens/book-detail-screen.tsx`.
La ruta reexporta la interfaz, igual que las pantallas principales. No añadas otro
`biblioteca/index.tsx` fuera de `(tabs)`: `/biblioteca` ya pertenece a la pestaña principal.

Una vez creada esa ruta, se puede abrir con:

```tsx
import { router } from 'expo-router';

router.push({
  pathname: '/biblioteca/[id]',
  params: { id: '42' },
});
```

Expo Router incorpora las nuevas rutas al Stack privado automáticamente. Registra un
`Stack.Screen` adicional en su layout solo cuando necesites configurar opciones específicas.
Al abrir el detalle se cubren las pestañas y no aparece la barra inferior. El botón de regreso
de la interfaz debe llamar a `router.back()`; Atrás de Android también vuelve a la pestaña
de origen conservando su estado. Los layouts ocultan el encabezado nativo por defecto.
Para un enlace directo sin historial previo, el ancla `(tabs)` deja las pestañas debajo del detalle.

Los grupos `(app)` y `(tabs)` no forman parte de la URL: las rutas públicas actuales conservan
sus direcciones. Mantén componentes reutilizables fuera de `src/app/`, en `src/components/`.
Esta estructura no añade todavía pantallas de detalle ni formularios.

`src/auth/provider.tsx` expone `useAuth()` con `user`, `isAuthenticated`, `isLoading`, `signIn` y `signOut`.
`signIn` guarda el token y publica el usuario devuelto por el login en el contexto.
Al restaurar la sesión, `/auth/me` recupera el usuario; cerrar o invalidar la sesión lo limpia.
Las pantallas pueden consultar sus datos con `const { user } = useAuth()`.
`src/auth/token-store.ts` centraliza el token y notifica sus cambios al proveedor. En Android/iOS
se persiste en SecureStore; en web solo vive en memoria y se pierde al recargar la página.
Si la restauración no se puede verificar (por ejemplo, sin conexión), las rutas privadas
permanecen bloqueadas; un fallo de red no borra el token guardado.

## API, consultas y caché

La validación de formularios vive en `src/schemas/`. `loginSchema`, en `login.ts`,
valida correo y contraseña con Zod; `LoginCredentials` se infiere del mismo esquema.
El login valida antes de enviar y muestra los errores junto a cada campo. El correo
se recorta; la contraseña se conserva exactamente como se escribió, es obligatoria
y admite hasta 72 bytes UTF-8, igual que el backend.

La configuración está en `src/api/`: `client.ts` configura el entorno y timeout,
crea la instancia Axios y registra los interceptores; `errors.ts` estandariza los errores de FastAPI,
`query-client.ts` configura la caché, `provider.tsx` sincroniza conectividad y foco,
y `books.ts` contiene la consulta de ejemplo. `index.ts` exporta las interfaces públicas.
Los proveedores ya están montados en el layout raíz. El login y la restauración de sesión
usan los endpoints de autenticación; las cuatro secciones básicas todavía no consultan datos.

### Configurar la dirección del backend

Desde PowerShell, copia el ejemplo y edita `.env.local` (ignorado por Git):

```powershell
Copy-Item .env.example .env.local
```

`EXPO_PUBLIC_API_URL` debe incluir el prefijo real del backend, `/api`:

| Entorno | URL de desarrollo |
| --- | --- |
| Emulador Android estándar | `http://10.0.2.2:8000/api` |
| iOS Simulator (en macOS) | `http://localhost:8000/api` |
| Expo Web en la computadora del backend | `http://localhost:8000/api` |
| Dispositivo físico en la misma red | `http://<IP-LAN-de-tu-computadora>:8000/api` |

Para un dispositivo físico, inicia FastAPI con `python -m uvicorn main:app --host 0.0.0.0 --port 8000`
desde el proyecto backend y permite el puerto en el firewall local. Para web, el backend debe permitir
el origen que muestra Expo en su configuración CORS. En producción, configura la URL HTTPS del servidor.
Recarga completamente la app después de cambiar la variable. Las variables `EXPO_PUBLIC_` son públicas:
no incluyas tokens ni secretos. Si falta la URL, la primera consulta mostrará un error de configuración;
las pantallas sin consultas pueden abrirse normalmente.

### Configurar el inicio de sesión con Google y GitHub

1. Para una base nueva, aplica `sql/01_schema.sql`. Si tu base es anterior al inicio de sesión social, aplica `sql/07_social_auth.sql`. Despliega la versión de FastAPI que acepta `code_verifier` en `POST /auth/github`.
2. En Google Cloud, conserva el cliente OAuth de tipo **Aplicación web**. Copia su ID en `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` en `.env.local` y en `GOOGLE_CLIENT_IDS` en el `.env` de FastAPI. En el mismo proyecto, ve a **Clientes → Crear cliente → Android**. Registra el paquete `com.lectio.app` y el SHA-1 del certificado que firma la app que vas a instalar. Para una compilación local en Windows, ejecuta `./gradlew.bat :app:signingReport` desde `android` y copia el SHA-1 de la variante `debug`. El ID Android queda registrado en Google Cloud. Si más adelante compilas para iOS, crea el cliente de tipo iOS para `com.lectio.app` y completa `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.
3. En la OAuth App de GitHub, registra `lectio://auth/github` como **Authorization callback URL**. Usa el mismo ID en `EXPO_PUBLIC_GITHUB_CLIENT_ID` en la app y en `GITHUB_CLIENT_ID` en FastAPI. Define `GITHUB_CLIENT_SECRET` en FastAPI. Lectiio solicita `user:email` para obtener el correo primario verificado.
4. Genera una compilación de desarrollo con `npx expo run:android`. Si usas EAS, ejecuta `npx eas-cli@latest build --profile development --platform android`, configura los mismos IDs públicos en el entorno de compilación y registra en Google Cloud el SHA-1 de la firma de EAS si es distinto al local. Expo Go no admite estos flujos. Expo Web usa el acceso por correo y contraseña.

### Agregar contraseña a una cuenta de Google

En **Perfil → Seguridad → Agregar contraseña**, ingresa y confirma una contraseña de al menos 8 caracteres (máximo 72 bytes UTF-8). Confirma con la misma cuenta de Google vinculada al perfil. Después podrás ingresar con el correo del perfil y la contraseña, además de seguir usando Google. Esta verificación requiere la aplicación nativa de Lectio; la acción está deshabilitada en Expo Go y web. El backend debe incluir `GET /api/auth/password` y `POST /api/auth/password`; no requiere migración. Una contraseña ya configurada no se reemplaza mediante esta función.

### Agregar libros desde un teléfono

En Biblioteca, toca **+** para llenar el formulario o escanear el ISBN de la contraportada. Para el escaneo, configura `GOOGLE_BOOKS_API_KEY` en el `.env` de FastAPI y reinicia el backend. Inicia Expo con `npx expo start --go` y abre la app en Expo Go en la misma red que FastAPI, o usa la compilación de desarrollo descrita a continuación para disponer también de OCR. Revisa la edición encontrada y toca **Confirmar y guardar**. El libro se agrega como **Por leer**.

### Exportar apuntes

Abre **Perfil → Exportar apuntes**, elige el libro y descarga un archivo **Markdown** o **PDF**. El archivo incluye las citas, los comentarios y las páginas. Las fotos se señalan como adjuntos disponibles en Lectiio.

En Android se elige la carpeta de destino, en iOS se usa el menú del sistema para guardar el archivo y en web se descarga desde el navegador. Si usas una compilación de desarrollo de la app, vuelve a compilarla para incluir Expo Sharing. La función requiere que FastAPI tenga instalado ReportLab y esté actualizado.

### Capturar citas con Google ML Kit

En el detalle de un libro, abre **Agregar nota → Capturar cita**, o **Leer cita desde galería**. El teléfono reconoce el texto original y abre una revisión editable. Corrige errores, elimina el texto sobrante y pulsa **Usar cita** para incorporarlo al formulario. La cita escrita no se reemplaza hasta ese momento. Puedes añadir página y comentario o guardar únicamente la cita.

Las capturas OCR no adjuntan la foto inicialmente. Activa **Guardar foto con la nota** para conservarla; la imagen se convierte a JPEG y se reduce al guardarla. Las fotos adjuntadas mediante las acciones normales mantienen el guardado de imagen activado. **Extraer texto de esta foto** permite reintentar sin volver a capturarla. Quitar la foto no borra la cita revisada.

El módulo local `modules/lectio-text-recognition` utiliza Expo Modules API y los SDK oficiales de Google ML Kit en Kotlin y Swift. Incluye el modelo latino para reconocer español sin conexión desde el primer uso. No requiere API key, configuración de Firebase ni una variable nueva en `.env`. `EXPO_PUBLIC_API_URL` sigue siendo la dirección de FastAPI, incluyendo `/api`, y el guardado requiere conexión.

Antes de utilizarlo, aplica `sql/05_note_quotes.sql` en las bases existentes del backend (después de `04_note_images.sql`) y actualiza FastAPI. Para una base nueva basta con el esquema inicial actualizado.

El OCR necesita una **compilación nativa propia**. Expo Go y web permiten introducir citas manualmente e indican que la captura no está disponible, sin impedir el uso del formulario.

Compilación Android local, con Android Studio, JDK y SDK configurados:

```powershell
npm install
npm run android
```

En macOS, con Xcode, puedes usar `npm run ios`. Expo genera las carpetas nativas; no edites manualmente sus archivos para configurar el OCR. Para crear una compilación de desarrollo en la nube, usa una cuenta Expo y el perfil incluido en `eas.json`:

```powershell
npx eas-cli@latest build --profile development --platform android
# Para iOS: sustituye android por ios; necesita la configuración de firma de Apple.
npx expo start --dev-client
```

Instala el binario generado en el dispositivo. Vuelve a compilar al cambiar el módulo nativo; una actualización JavaScript no añade ML Kit a un binario anterior.

Para verificar la función en cada plataforma: capturar una página en español con tildes, revisar y editar el texto, cancelar la revisión conservando la cita previa, denegar el permiso de cámara, probar una foto sin texto y reintentar desde galería, extraer texto sin conexión, y guardar con y sin foto. Comprueba que el libro muestre la cita, la página y el comentario confirmados. En web y Expo Go verifica que siga disponible la entrada manual.

### Notas y calificación en el detalle

Abre un libro de Biblioteca y toca **Agregar nota** para escribir un comentario, adjuntar una foto o guardar ambos. Puedes elegir la imagen de la galería o tomarla con la cámara. El detalle muestra las notas guardadas. Toca **Marcar como leído** para completar el progreso y habilitar la calificación de 1 a 5 estrellas. Esta función requiere que FastAPI tenga aplicada la migración `sql/04_note_images.sql` si la base se creó antes de las notas con fotos.

### Probar el temporizador en Android

Instala una compilación nativa nueva y abre **Biblioteca → Detalle del libro → Iniciar sesión de lectura**. Al iniciar, concede el permiso de notificaciones si Android lo solicita. La notificación muestra el tiempo transcurrido del cronómetro libre o el tiempo restante de Pomodoro. Tócala para volver a los controles de Lectiio.

Durante la prueba, minimiza la app, pausa y reanuda el temporizador y comprueba que la notificación se retire al detener la sesión o al vencer Pomodoro. Para guardar una sesión nueva, usa una página final mayor que la inicial.

### Consumir la búsqueda de libros

Ejemplo de componente para una futura pantalla, sin modificar el login:

```tsx
import { Button, ScrollView, Text, View } from 'react-native';

import { getApiErrorMessage, useSearchBooks } from '@/api';

export function BookSearchResults({ term }: { term: string }) {
  const { data, error, isError, isFetching, isLoading, refetch } = useSearchBooks(term);

  if (!term.trim() || term.trim().length > 300) {
    return <Text>Escribe entre 1 y 300 caracteres.</Text>;
  }

  return (
    <View>
      <Button title="Actualizar" disabled={isFetching} onPress={() => void refetch()} />
      {isLoading && <Text>Cargando libros…</Text>}
      {isFetching && !isLoading && <Text>Actualizando…</Text>}
      {isError && <Text accessibilityRole="alert">{getApiErrorMessage(error)}</Text>}
      {data?.length === 0 && <Text>No se encontraron libros.</Text>}
      <ScrollView>
        {data?.map((book, index) => (
          <Text key={book.external_id ?? book.isbn ?? `${book.title}-${index}`}>
            {book.title} — {book.authors}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}
```

`searchBooks(query, signal?)` también está disponible para llamadas directas con Axios;
esas llamadas no usan la caché de TanStack Query. El hook devuelve `ExternalBook[]` y usa
la clave `['books', 'search', query.trim()]`. Desactiva búsquedas vacías o de más de 300
caracteres y transmite la señal de cancelación a Axios.

Para invalidar las búsquedas después de una futura mutación:

```tsx
import { useQueryClient } from '@tanstack/react-query';

// Dentro de un componente o hook bajo ApiProvider:
const client = useQueryClient();
await client.invalidateQueries({ queryKey: ['books', 'search'] });
```

La invalidación marca las búsquedas como desactualizadas y vuelve a consultar las activas.
La caché vive únicamente en memoria: los datos se consideran recientes durante un minuto,
y las consultas inactivas se eliminan después de 30 minutos. Reiniciar el proceso o recargar
la app crea una caché vacía; pasar a segundo plano no la borra.
Al regresar a primer plano o recuperar conexión, se actualizan las consultas activas desactualizadas.
En web se conserva la detección del navegador; en Android/iOS se usan AppState y Expo Network.

Axios tiene un timeout de 15 segundos. Las consultas reintentan una sola vez ante errores de red
o respuestas 5xx; los errores 4xx, cancelaciones y problemas de configuración no se reintentan.
Las mutaciones tienen los reintentos desactivados.

### Consultar los libros del usuario

`src/api/user.ts` ofrece `getBooksForUser(userId, status?, signal?)` y el hook
`useBooksForUser(userId, status?)`, exportados desde `@/api`. Usan
`GET /users/{user_id}/books`; el cliente añade automáticamente el token Bearer.
Usa el ID de `useAuth().user`: el backend permite consultar solo la propia cuenta.

```tsx
import { Text, View } from 'react-native';
import { getApiErrorMessage, useBooksForUser } from '@/api';
import { useAuth } from '@/auth/provider';

export function MyBooks() {
  const { user } = useAuth();
  const { data: books = [], isLoading, error } = useBooksForUser(user?.id);

  if (!user) return null;
  if (isLoading) return <Text>Cargando libros…</Text>;
  if (error) return <Text>{getApiErrorMessage(error)}</Text>;

  return (
    <View>
      {books.length === 0 && <Text>Aún no tienes libros.</Text>}
      {books.map((entry) => <Text key={entry.id}>{entry.book.title}</Text>)}
    </View>
  );
}
```

Para obtener solo lecturas actuales, usa `useBooksForUser(user?.id, 'reading')`.
También se admiten `want_to_read`, `finished` y `abandoned`.
La consulta espera un ID válido y separa la caché por usuario y filtro mediante
`['users', userId, 'books', status ?? null]`. La señal de React Query cancela la petición Axios.
`entry.id` identifica la entrada de biblioteca (`user_book_id`); `entry.book.id` identifica
el libro del catálogo. Las fechas se reciben como cadenas y `UserBook` incluye estado,
páginas, porcentaje de progreso, valoración y reseña.

### Errores globales y expiración de sesión

El interceptor de respuesta rechaza los errores con `ApiError`, que expone `message`,
`code`, `status` (si hubo respuesta HTTP) y `details` (el campo `detail` de FastAPI).
`getApiErrorMessage(error)` sigue disponible para mostrar mensajes en las pantallas.
Los errores de validación concatenan los mensajes de FastAPI; red y timeout tienen
mensajes propios. Las cancelaciones conservan el error original de Axios.

El interceptor obtiene el token de `src/auth/token-store.ts` y lo envía como
`Authorization: Bearer <token>`. Las solicitudes a `/auth/login` y `/auth/register`
no envían ese encabezado. SecureStore no se consulta en web.

Ante un `401` de una solicitud con Bearer, si el token enviado sigue siendo el guardado,
se invalida la sesión compartida, se elimina el token y se limpia la caché de consultas
y mutaciones. El `Stack.Protected` principal bloquea las rutas privadas y abre `/login`.
Varios `401` simultáneos del mismo token comparten ese cierre de sesión.
Una respuesta tardía de un token anterior no cierra una sesión nueva. Si el borrado
falla, se limpia la caché, se vuelve al login y se impide reutilizar ese token en el
proceso actual. Un `403` o un error de credenciales del login no cierran la sesión.
El backend no ofrece renovación del token; al vencer se requiere iniciar sesión de nuevo.

```tsx
import { ApiError, apiClient, getApiErrorMessage } from '@/api';

try {
  await apiClient.get('/auth/me');
} catch (error) {
  if (error instanceof ApiError && error.code === 'SESSION_EXPIRED') {
    // El interceptor ya gestionó el cierre de la sesión correspondiente.
    return;
  }
  console.warn(getApiErrorMessage(error));
}
```

Referencias: [TanStack Query en React Native](https://tanstack.com/query/latest/docs/framework/react/react-native),
[Expo Network SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/network/)
y [variables de entorno de Expo](https://docs.expo.dev/guides/environment-variables/).

## Pruebas móviles

Las suites de `tests/` usan Vitest Native y cubren la API, la sesión, la Biblioteca y la validación del inicio de sesión. Los adaptadores de Axios y las simulaciones de almacenamiento permiten ejecutarlas sin backend, emulador ni credenciales.

Usa Node 22.22.3+ en la rama 22, Node 24.12+ en la rama 24 o Node 26+. [Requisitos de Vitest Native](https://vitest-native.danfry.dev/guide/install)

```bash
npm test
npm run test:watch
```

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
