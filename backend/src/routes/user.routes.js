import { Router } from 'express'
import { PERMISSIONS } from '../config/rbac.js'
import * as controller from '../controllers/user.controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'
import { validate } from '../middleware/validate.js'
import { users as schema } from '../validators/schemas.js'

const router = Router()

// Everything here is admin only
router.use(authenticate, authorize(PERMISSIONS.USERS_MANAGE))

router.get('/', controller.list)
router.post('/', validate(schema.create), controller.create)
router.patch('/:id', validate(schema.update), controller.update)
router.delete('/:id', validate(schema.idParam), controller.remove)

export default router
