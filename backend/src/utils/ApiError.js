/** An error that carries the HTTP status and a message that is safe to show to users. */
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export const badRequest = (message, details) => new ApiError(400, message, details)
export const unauthorized = (message = 'Sign in to continue') => new ApiError(401, message)
export const forbidden = (message = 'Your role does not allow that') => new ApiError(403, message)
export const notFound = (message = 'Not found') => new ApiError(404, message)
export const conflict = (message) => new ApiError(409, message)
