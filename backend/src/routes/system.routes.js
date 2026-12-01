import { Router } from 'express'
import { PERMISSIONS } from '../config/rbac.js'
import * as controller from '../controllers/system.controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'

const router = Router()

router.use(authenticate, authorize(PERMISSIONS.STORAGE_VIEW))

router.get('/vitals', controller.vitals) // live: CPU, memory, temperatures, network, power
router.get('/info', controller.info) // static: board, OS, kernel, addresses

export default router
