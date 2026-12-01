import fs from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { API_PREFIX, config } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import routes from './routes/index.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  if (config.trustProxy) app.set('trust proxy', 1)

  app.use(
    helmet({
      // The app is served over plain HTTP on the home network, so do not force https upgrades
      contentSecurityPolicy: { useDefaults: true, directives: { 'upgrade-insecure-requests': null } },
      strictTransportSecurity: false,
    }),
  )
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.clientOrigins.includes(origin)),
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
    }),
  )
  if (!config.isTest) app.use(morgan(config.isProd ? 'combined' : 'dev'))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  app.use(API_PREFIX, routes)

  // Optional: serve the built web app from this server (FRONTEND_DIST=../frontend/dist), one address, no CORS
  if (config.frontendDist && fs.existsSync(path.join(config.frontendDist, 'index.html'))) {
    app.use(express.static(config.frontendDist))
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith(API_PREFIX)) return next()
      res.sendFile(path.join(config.frontendDist, 'index.html'))
    })
  }

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
