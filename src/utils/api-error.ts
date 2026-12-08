// [BE] src/utils/api-error.ts
export type ApiError = Error & {
  status: number;
  errors?: unknown;
  isApiError: true;
};

export const createApiError = (
  message: string,
  status = 400,
  errors?: unknown
): ApiError => {
  const error = new Error(message) as ApiError;
  return Object.assign(error, { status, errors, isApiError: true as const });
};

export const isApiError = (err: unknown): err is ApiError =>
  typeof err === "object" && err !== null && "isApiError" in err;