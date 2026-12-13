# Guía para Codex · Lectiio móvil

Lectiio organiza una biblioteca personal y registra el progreso de lectura. Usa Expo SDK 58, React Native, TypeScript, Expo Router, TanStack Query y Axios. La API REST de FastAPI vive en el repositorio hermano `../lectio-fastapi`.

## Funciones actuales

- **Inicio y Estadísticas.** Inicio muestra el libro en lectura, la actividad y la meta diaria editable. Estadísticas ofrece gráficos y un calendario filtrable. Cada fecha se compara con la meta vigente ese día.
- **Biblioteca.** Agrega libros por ISBN, búsqueda por título o autor mientras se escribe, o formulario manual. Si el ISBN falla o no hay resultados, ofrece búsqueda y entrada manual. El detalle reúne avance, sesiones, calificación y apuntes.
- **Lectura y apuntes.** El cronómetro y Pomodoro conservan un borrador local. El OCR con Google ML Kit permite revisar una cita antes de usarla. Los apuntes admiten texto, páginas y fotos. La exportación genera PDF o Markdown con todos los apuntes del libro.
- **Acceso y perfil.** Admite correo y contraseña y, en compilaciones nativas configuradas, Google y GitHub. Una cuenta de Google sin contraseña puede agregarla desde Perfil. El menú de tres puntos de Inicio, Estadísticas y Perfil enlaza con Agregar libro y Exportar apuntes.

## Dónde trabajar

- Usa [src/app/](src/app/) y Expo Router para la navegación. Lee [la guía de rutas](src/app/AGENTS.md) antes de cambiar pestañas, rutas protegidas o reglas de sesión.
- Coloca las pantallas en [src/screens/](src/screens/) y los componentes compartidos en [src/components/](src/components/). Reutiliza `useTheme()` y los colores del proyecto para los temas claro y oscuro. El alias `@/` apunta a `src/`.
- Centraliza las consultas en [src/api/](src/api/) y la sesión en [src/auth/](src/auth/). Reutiliza `apiClient`, los hooks y `getApiErrorMessage()`. Usa `useAuth()` para obtener el usuario y separa por cuenta las consultas personales.
- La validación de formularios vive en `src/schemas/` y `src/resolvers/`. El módulo nativo de OCR está en [modules/lectio-text-recognition/](modules/lectio-text-recognition/).

## Contratos con la API

- `UserBook.id` identifica la entrada de biblioteca para sesiones, apuntes y exportaciones. `UserBook.book.id` identifica el libro del catálogo. Conserva esa distinción al agregar acciones en el detalle.
- La meta de Inicio usa `GET /stats/reading-activity` y se modifica con `PUT /users/me/reading-goal`. El calendario usa `goal_targets` de `GET /stats/reading-period`. Al guardar una meta o registrar una sesión, actualiza las consultas afectadas.
- La caché de consultas vive en memoria. En Android/iOS se conserva el token en SecureStore y `GET /auth/me` valida la sesión al abrir la app. Sin conexión pueden seguir visibles los datos en memoria y funcionar el OCR y el temporizador. Los cambios en la cuenta y el historial requieren acceso a la API.

## Desarrollo y verificación

Configura `EXPO_PUBLIC_API_URL` con `/api` al final, tomando [.env.example](.env.example) como referencia. Usa `10.0.2.2` desde el emulador Android y la IP de la computadora desde un teléfono en la misma red. Los valores `EXPO_PUBLIC_` son públicos. Mantén los secretos en el backend.

Usa npm y `npx expo install` para dependencias de Expo. Antes de usar una API de Expo o React Native, consulta la [referencia del SDK 58](https://docs.expo.dev/versions/v58.0.0/) o la versión que indique [package.json](package.json). Para OCR, OAuth o cambios en módulos nativos, usa `npm run android`, `npm run ios` o una compilación EAS con el perfil `development` de [eas.json](eas.json). Configura los cambios nativos en `app.json` o en los complementos de Expo.

```powershell
npx tsc --noEmit
npm run lint
npm test
```

Vitest Native requiere Node 22.22.3+, 24.12+ o 26+, según la rama. Comprueba el flujo afectado en un dispositivo cuando modifiques cámara, teclado, permisos u OAuth. El [README](README.md) detalla la configuración de Google, GitHub y las compilaciones.
