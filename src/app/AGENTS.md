# Enrutamiento de Lectiio

Esta guía describe las rutas de `src/app/` y complementa el `AGENTS.md` de la raíz. El proyecto usa Expo Router con entrada `expo-router/entry`, configurada en `package.json`.

## Organización de las rutas

Expo Router construye la navegación a partir de los archivos de pantalla. `index.tsx` representa la raíz de su directorio y `_layout.tsx` configura el navegador y los proveedores de sus rutas hijas. Los directorios entre paréntesis son grupos de rutas y no agregan segmentos a la URL.

```text
src/app/
├── _layout.tsx                 Proveedores y protección de sesión
├── index.tsx                   / → WelcomeScreen
├── login.tsx                   /login → LoginScreen
└── (app)/                      Área autenticada
    ├── _layout.tsx             Stack del área autenticada
    ├── explore.tsx             /explore → redirección a /biblioteca
    └── (tabs)/                 Navegación principal por pestañas
        ├── _layout.tsx         Configuración de Tabs
        ├── inicio.tsx         /inicio → HomeScreen
        ├── biblioteca.tsx     /biblioteca → LibraryScreen
        ├── estadisticas.tsx   /estadisticas → StatisticsScreen
        └── perfil.tsx         /perfil → ProfileScreen
```

Los archivos de las pantallas en esta carpeta suelen limitarse a reexportar el componente correspondiente de `src/screens/`. Por ejemplo, `inicio.tsx` exporta por defecto `@/screens/home-screen`. El alias `@/` apunta a `src/` según `tsconfig.json`.

## Estructura raíz y autenticación

`src/app/_layout.tsx` monta `ApiProvider`, el `ThemeProvider` de navegación y `AuthProvider`. También adapta los colores de navegación y la barra de estado al tema del dispositivo.

`AppStack` consulta `useAuth()` y organiza el acceso con `Stack.Protected`.

| Estado de sesión | Pantallas disponibles |
| --- | --- |
| `isLoading` | `SessionLoadingScreen` mientras se verifica la sesión |
| `isAuthenticated === false` | Bienvenida (`index`) e inicio de sesión (`login`) |
| `isAuthenticated === true` | Grupo `(app)` y sus rutas hijas |

`AuthProvider`, en `src/auth/provider.tsx`, restaura el token y valida la sesión con el backend antes de habilitar las pantallas privadas. `isAuthenticated` requiere tanto token como usuario.

El flujo habitual de entrada es el siguiente.

1. Al abrir la aplicación se verifica la sesión guardada.
2. Sin sesión válida se habilita la bienvenida. Al terminar la animación del libro, `WelcomeScreen` ejecuta `router.replace('/login')`.
3. El formulario llama a `signIn()`. Al completarse la autenticación, cambia el estado del proveedor y `Stack.Protected` habilita el área privada. El formulario delega ese cambio de navegación al layout raíz.
4. Cuando se cierra o invalida la sesión, el cambio de estado vuelve a habilitar las rutas públicas.

La protección del navegador controla qué pantallas están disponibles en el cliente. Los endpoints privados también requieren la autorización del backend.

## Navegación privada y pestañas

`src/app/(app)/_layout.tsx` registra `(tabs)` y `explore` dentro de un `Stack` con encabezados nativos ocultos. Su `unstable_settings.anchor` apunta a `(tabs)`.

`src/app/(app)/(tabs)/_layout.tsx` usa `Tabs` de `expo-router/js-tabs`. Su ancla es `inicio`, que actúa como ruta inicial de las pestañas, y `backBehavior="initialRoute"` dirige el comportamiento de regreso hacia esa ruta.

Las pestañas se generan desde `mainSections`, definido en `src/constants/main-sections.ts`. Las claves de ese objeto coinciden con los nombres de archivo (`inicio`, `biblioteca`, `estadisticas` y `perfil`). El objeto proporciona los títulos y los iconos de cada pestaña. El layout configura sus colores con `useTheme()` y ajusta la barra al área segura inferior.

`/explore` es una ruta privada que renderiza `<Redirect href="/biblioteca" />`.

## Cómo agregar o modificar rutas

- Mantener los componentes de pantalla en `src/screens/` y usar los archivos de ruta para exportarlos. Colocar componentes compartidos, hooks y acceso a la API en sus carpetas correspondientes fuera de `src/app/`.
- Para agregar una pestaña privada, crear su archivo en `(app)/(tabs)/` y agregar una entrada con el mismo nombre en `mainSections`.
- Para agregar una pantalla privada fuera de la barra de pestañas, crearla bajo `(app)/` y configurar sus opciones en el `Stack` privado cuando corresponda.
- Para agregar una pantalla pública, crearla junto a `login.tsx` y registrarla en el bloque público de `Stack.Protected` del layout raíz.
- Usar las rutas de URL como `/inicio` o `/biblioteca` para la navegación habitual. Los grupos `(app)` y `(tabs)` organizan los navegadores sin formar parte de esas URLs.
- Importar `Link`, `router`, `Redirect` y `useLocalSearchParams` desde `expo-router` según la necesidad. Para las pestañas, seguir la importación existente desde `expo-router/js-tabs`.
- Al modificar nombres de rutas, actualizar sus enlaces, los registros de los layouts, las anclas y las claves de `mainSections` que correspondan. Expo tiene habilitadas las rutas tipadas en `app.json`.

## Verificación

Desde la raíz del proyecto, ejecutar `npx tsc --noEmit` y `npm run lint`. Si se cambia el enrutamiento, comprobar también la entrada sin sesión, la restauración de sesión, el acceso directo a una ruta privada, el cambio entre pestañas y la salida al cerrar sesión.

## Referencias

- [Notación de Expo Router](https://docs.expo.dev/router/basics/notation/)
- [Rutas protegidas](https://docs.expo.dev/router/advanced/protected/)
- [Navegación mediante Stack](https://docs.expo.dev/router/advanced/stack/)
