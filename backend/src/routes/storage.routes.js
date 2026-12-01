import { Router } from 'express'
import { PERMISSIONS } from '../config/rbac.js'
import * as controller from '../controllers/storage.controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'
import { validate } from '../middleware/validate.js'
import { storages as schema } from '../validators/schemas.js'

const router = Router()

router.use(authenticate)

router.get('/', authorize(PERMISSIONS.STORAGE_VIEW), controller.list)
router.get('/:id', authorize(PERMISSIONS.STORAGE_VIEW), validate({ params: schema.power.params }), controller.show)
router.post('/:id/power', authorize(PERMISSIONS.STORAGE_MANAGE), validate(schema.power), controller.power)

export default router
