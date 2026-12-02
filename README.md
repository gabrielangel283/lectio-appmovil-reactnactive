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

## API, consultas y caché

La configuración está en `src/api/`: `config.ts` contiene el entorno y timeout,
`client.ts` crea la instancia Axios, `errors.ts` extrae mensajes de FastAPI,
`query-client.ts` configura la caché, `provider.tsx` sincroniza conectividad y foco,
y `books.ts` contiene la consulta de ejemplo. `index.ts` exporta las interfaces públicas.
El proveedor ya está montado en el layout raíz; las pantallas actuales no hacen solicitudes nuevas.

### Configurar la dirección del backend

Desde PowerShell, copia el ejemplo y edita `.env.local` (ignorado por Git):

```powershell
Copy-Item .env.example .env.local
```

`EXPO_PUBLIC_API_URL` debe incluir el prefijo real del backend, `/api/v1`:

| Entorno | URL de desarrollo |
| --- | --- |
| Emulador Android estándar | `http://10.0.2.2:8000/api/v1` |
| iOS Simulator (en macOS) | `http://localhost:8000/api/v1` |
| Expo Web en la computadora del backend | `http://localhost:8000/api/v1` |
| Dispositivo físico en la misma red | `http://<IP-LAN-de-tu-computadora>:8000/api/v1` |

Para un dispositivo físico, inicia FastAPI con `python -m uvicorn main:app --host 0.0.0.0 --port 8000`
desde el proyecto backend y permite el puerto en el firewall local. Para web, el backend debe permitir
el origen que muestra Expo en su configuración CORS. En producción, configura la URL HTTPS del servidor.
Recarga completamente la app después de cambiar la variable. Las variables `EXPO_PUBLIC_` son públicas:
no incluyas tokens ni secretos. Si falta la URL, la primera consulta mostrará un error de configuración;
las pantallas sin consultas pueden abrirse normalmente.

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
Las mutaciones tienen los reintentos desactivados. La autenticación y persistencia no están incluidas;
TanStack Query gestiona datos del servidor y el estado visual sigue siendo local.

Referencias: [TanStack Query en React Native](https://tanstack.com/query/latest/docs/framework/react/react-native),
[Expo Network SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/network/)
y [variables de entorno de Expo](https://docs.expo.dev/guides/environment-variables/).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
