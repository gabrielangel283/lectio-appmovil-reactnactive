import { QueryClient } from '@tanstack/react-query';
import { isAxiosError, isCancel } from 'axios';

import { ApiError } from './errors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Mantiene los datos considerados vigentes durante 60 segundos.
      staleTime: 60_000,
      // Conserva en caché las consultas inactivas durante 30 minutos
      gcTime: 30 * 60_000,
      // Vuelve a consultar cuando la aplicación recupera el foco de la ventana.
      refetchOnWindowFocus: true,
      // Permite volver a obtener los datos al montar un componente si están obsoletos.
      refetchOnMount: true,
      // Vuelve a consultar las consultas activas cuando se recupera la conexión.
      refetchOnReconnect: true,
      // Decide si se debe reintentar una consulta según el tipo y el estado del error.
      retry: (failureCount, error) => {
        // Un solo reintento: el primer intento falla con failureCount = 0
        // y el siguiente con failureCount = 1, momento en el que se detiene.
        if (failureCount >= 1 || isCancel(error)) {
          return false;
        }

        if (error instanceof ApiError) {
          // Solo se reintenta ante errores de red, tiempo de espera o respuestas HTTP 5xx.
          return error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT' ||
            (error.status !== undefined && error.status >= 500 && error.status < 600);
        }

        if (!isAxiosError(error)) {
          // Los errores desconocidos no forman parte de los casos reintentables.
          return false;
        }

        // Con una respuesta Axios se reintentan solo los errores 5xx.
        // Sin respuesta, pero con una petición realizada, se interpreta como fallo de red.
        return error.response
          ? error.response.status >= 500 && error.response.status < 600
          : Boolean(error.request);
      },
    },
    // Las operaciones de escritura no se reintentan automáticamente.
    mutations: { retry: false },
  },
});
