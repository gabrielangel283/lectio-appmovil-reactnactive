Esta es una aplicación móvil desarrollada con Expo y React Native. Priorizar el diseño para dispositivos móviles, el rendimiento y la compatibilidad entre plataformas.

## Contexto del proyecto

Lectio (marca visible Lectiio) es una aplicación de seguimiento de libros y lectura, con backend FastAPI en el repositorio hermano `../lectio-fastapi`. Usa TypeScript estricto, React, Expo Router, TanStack Query, Axios y formularios con React Hook Form y Zod. El proyecto usa npm y `package-lock.json`.

- `src/app/` contiene rutas y estructuras de navegación. Consultar [src/app/AGENTS.md](src/app/AGENTS.md) para el flujo de navegación y la protección de rutas.
- `src/screens/` contiene las interfaces de pantalla y `src/components/` los componentes compartidos.
- `src/api/` centraliza el cliente HTTP, errores, consultas y caché; `src/auth/` centraliza la sesión y el almacenamiento del token.
- `src/schemas/` contiene la validación Zod y `src/resolvers/` su integración con los formularios.
- `src/constants/` y `src/hooks/` contienen los colores, la configuración compartida y los hooks. El alias `@/` apunta a `src/`.
- La interfaz está en español y sigue el tema claro u oscuro del dispositivo. Reutilizar `useTheme()` y los colores de `src/constants/theme.ts` para superficies y textos; el azul es el acento de la marca.

## API y sesión

- Configurar `EXPO_PUBLIC_API_URL` con la URL del backend incluyendo `/api/v1`. Las variables `EXPO_PUBLIC_` son públicas; mantener credenciales y tokens fuera de ellas y de los commits.
- Reutilizar `apiClient` y los hooks de `@/api`. El cliente añade el Bearer y normaliza errores con `ApiError`; `getApiErrorMessage()` prepara sus mensajes para la interfaz.
- Obtener el usuario mediante `useAuth()` y su `user.id` para las consultas personales. El token se guarda en SecureStore en Android/iOS y solo en memoria en web. El proveedor valida la sesión guardada antes de abrir las rutas privadas.
- `ApiProvider` y `AuthProvider` ya están montados en el layout raíz. La caché de TanStack Query vive en memoria y se limpia al cambiar o invalidar la sesión.
- `useBooksForUser(user?.id)` obtiene la biblioteca completa; acepta un filtro opcional por estado. `UserBook.id` identifica la relación usuario-libro y `UserBook.book.id` identifica el libro del catálogo.

## Consultar la documentación de la versión de Expo

Cada versión del SDK de Expo incorpora cambios que pueden romper la compatibilidad. Las API conocidas pueden haber cambiado de nombre, ubicación o haber sido eliminadas. Antes de escribir código que utilice una API de Expo, EAS o React Native:

1. Leer la versión principal del paquete `expo` en `package.json`.
2. Consultar la documentación correspondiente en `https://docs.expo.dev/versions/v<version-principal>.0.0/`.
3. Para otras consultas, revisar el [índice de documentación de Expo](https://docs.expo.dev/llms.txt), que incluye correcciones de errores habituales de los modelos de lenguaje. Seguir sus enlaces a la página específica que se necesite y basar la respuesta en esa documentación.

## Comandos

Si el proyecto utiliza Bun y tiene un archivo `bun.lock`, usar `bunx` en lugar de `npx`.

```bash
npx expo install <paquete>  # Usar siempre para instalar dependencias compatibles con el SDK
npx expo start              # Iniciar el servidor de desarrollo
npx expo lint               # Ejecutar el análisis de código
npx tsc --noEmit            # Comprobar los tipos de TypeScript
npx expo-doctor             # Diagnosticar problemas de dependencias y configuración
npx expo install --fix      # Corregir versiones de paquetes incompatibles
```

Ejecutar el análisis de código y la comprobación de tipos antes de dar una tarea por terminada.

Las pruebas TypeScript están en `tests/` y usan Vitest Native. Ejecutar `npm test` para la suite completa y `npm run test:watch` durante el desarrollo. Cubren el cliente API, la sesión, la Biblioteca y el esquema de inicio de sesión mediante adaptadores y simulaciones, sin necesitar un servidor activo. Vitest Native requiere Node 22.22.3+ en la rama 22, Node 24.12+ en la rama 24 o Node 26+.

## Navegación y enrutamiento

- Usar **Expo Router** para toda la navegación. Las rutas de pantalla están en `src/app/` y los archivos `_layout.tsx` definen los navegadores. Mantener los componentes, hooks y utilidades fuera de `src/app/`.
- Importar `Link`, `router` y `useLocalSearchParams` desde `expo-router`.
- Consultar la [introducción a Expo Router](https://docs.expo.dev/router/introduction.md).

## Compilación con EAS

Usar EAS para compilar, firmar y enviar la aplicación desde la nube (`eas build`, `eas submit`), y para distribuir actualizaciones remotas (`eas update`). Este flujo funciona sin una instalación local de Xcode o Android Studio. Ejecutar la herramienta de línea de comandos de EAS mediante `bunx eas-cli <comando>` en proyectos con Bun o `npx eas-cli@latest <comando>` en los demás casos, sustituyendo las llamadas a `eas` de los ejemplos de documentación.

Consultar la [documentación de EAS](https://docs.expo.dev/eas/index.md).

## Reglas

- Si las carpetas `ios/` y `android/` no existen, se generan mediante la generación nativa continua de Expo. Configurar el comportamiento nativo en `app.json` y en los complementos de configuración, sin crear ni editar esas carpetas manualmente.
- Expo Go incluye únicamente sus módulos nativos incorporados. Al agregar una biblioteca con código nativo, la aplicación necesita una compilación de desarrollo mediante `npx expo run:ios|android` en el equipo local o `eas build --profile development`.
- Preferir los módulos recomendados de Expo frente a bibliotecas de terceros y revisar las habilidades disponibles antes de agregar dependencias. Consultar la [referencia del SDK de Expo](https://docs.expo.dev/versions/latest/index.md).
