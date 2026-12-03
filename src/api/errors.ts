import { isAxiosError } from 'axios';

export type ApiErrorCode =
  | 'CONFIGURATION_ERROR'
  | 'SESSION_EXPIRED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'HTTP_ERROR'
  | 'UNKNOWN_ERROR';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number | undefined;
  readonly details: unknown;

  constructor(message: string, code: ApiErrorCode, status?: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function getDetailMessage(detail: unknown): string | undefined {
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim();
  }

  if (Array.isArray(detail)) {
    const messages = detail.flatMap((item: unknown) =>
      typeof item === 'object' && item !== null && 'msg' in item &&
      typeof item.msg === 'string' && item.msg.trim()
        ? [item.msg.trim()]
        : [],
    );

    return messages.length ? messages.join('\n') : undefined;
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (isAxiosError(error)) {
    const status = error.response?.status;
    const data: unknown = error.response?.data;
    const details = typeof data === 'object' && data !== null && 'detail' in data
      ? data.detail
      : undefined;
    const message = getDetailMessage(details);

    if (status !== undefined) {
      const code: ApiErrorCode = status === 401 ? 'UNAUTHORIZED'
        : status === 403 ? 'FORBIDDEN'
        : status === 422 ? 'VALIDATION_ERROR'
        : status >= 500 ? 'SERVER_ERROR'
        : 'HTTP_ERROR';
      const fallback = status === 401 ? 'Debes iniciar sesión para continuar.'
        : status === 403 ? 'No tienes permiso para realizar esta acción.'
        : status === 422 ? 'Revisa los datos enviados.'
        : status >= 500 ? 'El servidor no está disponible. Inténtalo más tarde.'
        : 'No se pudo completar la solicitud.';

      return new ApiError(message ?? fallback, code, status, details);
    }

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new ApiError('La solicitud tardó demasiado. Inténtalo de nuevo.', 'TIMEOUT');
    }

    if (error.request || error.code === 'ERR_NETWORK') {
      return new ApiError(
        'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
        'NETWORK_ERROR',
      );
    }
  }

  return new ApiError(
    error instanceof Error ? error.message : 'Ocurrió un error al consultar la API.',
    'UNKNOWN_ERROR',
  );
}

export function getApiErrorMessage(error: unknown): string {
  return normalizeApiError(error).message;
}
