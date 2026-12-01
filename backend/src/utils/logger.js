import { config } from '../config/env.js'

const stamp = () => new Date().toISOString().slice(11, 19)
const quiet = config.isTest

export const log = {
  info: (...a) => !quiet && console.log(stamp(), 'INFO ', ...a),
  warn: (...a) => !quiet && console.warn(stamp(), 'WARN ', ...a),
  error: (...a) => !quiet && console.error(stamp(), 'ERROR', ...a),
}
