import mongoose from 'mongoose'
import { config } from './env.js'
import { ensureAdmin } from '../services/user.service.js'
import { log } from '../utils/logger.js'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let stopping = false

mongoose.connection.on('disconnected', () => !stopping && log.warn('MongoDB disconnected, the driver will keep trying to reconnect'))
mongoose.connection.on('reconnected', () => log.info('MongoDB reconnected'))

/**
 * Connects in the background and keeps retrying, so the device can boot before Wi-Fi is up.
 * The HTTP server is already listening meanwhile; /health shows "connecting".
 */
export async function connectDb() {
  while (!stopping) {
    try {
      await mongoose.connect(config.mongo.uri, { dbName: config.mongo.dbName, serverSelectionTimeoutMS: 8000 })
      log.info('MongoDB connected')
      await ensureAdmin()
      return
    } catch (err) {
      log.warn(`MongoDB not reachable yet (${err.message.split('\n')[0]}). Retrying in 5 s`)
      await sleep(5000)
    }
  }
}

export async function disconnectDb() {
  stopping = true
  await mongoose.disconnect()
}
