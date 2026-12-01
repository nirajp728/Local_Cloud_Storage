import { ApiError } from '../utils/ApiError.js'
import { log } from '../utils/logger.js'

export const notFoundHandler = (req, _res, next) => next(new ApiError(404, `No route for ${req.method} ${req.path}`))

// Express 5 forwards errors from async handlers here automatically.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (res.headersSent) return req.socket.destroy()

  let status = 500
  let message = 'Something went wrong on the server'
  let details

  if (err instanceof ApiError) {
    ;({ status, message, details } = err)
  } else if (err?.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    message = err.code === 'LIMIT_FILE_SIZE' ? 'That file is larger than the upload limit' : `Upload problem: ${err.message}`
  } else if (err?.type === 'entity.parse.failed') {
    status = 400
    message = 'The request body is not valid JSON'
  } else if (err?.type === 'entity.too.large') {
    status = 413
    message = 'The request body is too large'
  } else if (err?.code === 11000) {
    status = 409
    message = 'That value is already in use'
  } else if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    status = 400
    message = 'Some of the values sent are not valid'
  } else if (err?.code === 'ENOSPC') {
    status = 507
    message = 'The drive is full'
  } else if (err?.code === 'EACCES' || err?.code === 'EPERM') {
    status = 500
    message = 'The server is not allowed to do that on the drive (check folder permissions)'
  }

  if (err instanceof ApiError) {
    if (status >= 500) log.warn(`${req.method} ${req.originalUrl} -> ${status} ${message}`)
  } else if (status >= 500) {
    log.error(`${req.method} ${req.originalUrl}`, err)
  }
  res.status(status).json({ message, ...(details ? { errors: details } : {}) })
}
