import { Router } from 'express'
import mongoose from 'mongoose'
import { requireDb } from '../middleware/guards.js'
import authRoutes from './auth.routes.js'
import fileRoutes from './file.routes.js'
import storageRoutes from './storage.routes.js'
import systemRoutes from './system.routes.js'
import userRoutes from './user.routes.js'

const router = Router()

// Public, works even while the database is still connecting
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting', uptimeSec: Math.floor(process.uptime()) })
})

router.use(requireDb)
router.use('/auth', authRoutes)
router.use('/users', userRoutes)
router.use('/storages', storageRoutes)
router.use('/files', fileRoutes)
router.use('/system', systemRoutes)

export default router
