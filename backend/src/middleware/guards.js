import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import { config } from '../config/env.js'
import { ApiError, forbidden } from '../utils/ApiError.js'

/** Everything except /health needs the user database. */
export function requireDb(_req, _res, next) {
  if (mongoose.connection.readyState !== 1) throw new ApiError(503, 'The user database is not connected yet. Try again in a moment.')
  next()
}

/** Slows down password guessing on login and register. */
export const authLimiter = config.auth.rateLimitMax
  ? rateLimit({
      windowMs: 15 * 60_000,
      limit: config.auth.rateLimitMax,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
    })
  : (_req, _res, next) => next()

/**
 * The refresh cookie is sent automatically by browsers, so endpoints that rely on it
 * only accept requests that come from the web app's own origin (CSRF defence).
 */
export function sameOriginOnly(req, _res, next) {
  const origin = req.get('origin')
  if (!origin) return next()
  const sameHost = (() => {
    try {
      return new URL(origin).host === req.get('host')
    } catch {
      return false
    }
  })()
  if (!sameHost && !config.clientOrigins.includes(origin)) throw forbidden('Request origin not allowed')
  next()
}
