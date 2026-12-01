import { Router } from 'express'
import { PERMISSIONS } from '../config/rbac.js'
import * as controller from '../controllers/file.controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'
import { receiveFiles } from '../middleware/upload.js'
import { validate } from '../middleware/validate.js'
import { files as schema } from '../validators/schemas.js'

const router = Router()
const { FILES_READ, FILES_WRITE, FILES_DELETE } = PERMISSIONS

router.use(authenticate)

router.get('/', authorize(FILES_READ), validate(schema.list), controller.list)
router.get('/recent', authorize(FILES_READ), controller.recent)
router.post('/folder', authorize(FILES_WRITE), validate(schema.folder), controller.createFolder)
// permission is checked before multer so nobody without files.write can fill the drive
router.post('/upload', authorize(FILES_WRITE), receiveFiles, controller.upload)
router.get('/:id/download', authorize(FILES_READ), validate(schema.byId), controller.download)
router.patch('/:id', authorize(FILES_WRITE), validate(schema.rename), controller.rename)
router.delete('/:id', authorize(FILES_DELETE), validate(schema.byId), controller.remove)

export default router
