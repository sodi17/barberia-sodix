/**
 * Cliente HTTP base para la API REST de Barbería Sodix
 * Incluye credentials: 'include' para enviar y recibir cookies httpOnly de sesión JWT
 */

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Array<{ field: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const url = endpoint.startsWith('http') ? endpoint : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  const config: RequestInit = {
    ...options,
    credentials: 'include',
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, config);

    if (!response.ok) {
      let errorData: ApiErrorResponse | null = null;
      try {
        errorData = await response.json();
      } catch {
        // La respuesta no era JSON
      }

      const code = errorData?.error?.code || 'UNKNOWN_ERROR';
      const message =
        errorData?.error?.message ||
        (response.status === 429
          ? 'Ha realizado demasiados intentos. Por favor, espere un momento.'
          : 'Ocurrió un error al procesar la solicitud.');

      throw new ApiError(response.status, code, message, errorData?.error?.details);
    }

    if (response.status === 204) {
      return {} as T;
    }

    return (await response.json()) as T;
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'No se pudo conectar con el servidor. Verifique su conexión a internet.',
    );
  }
}
