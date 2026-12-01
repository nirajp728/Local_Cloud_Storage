import { Router } from 'express'
import * as auth from '../controllers/auth.controller.js'
import * as oauth from '../controllers/oauth.controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { authLimiter, sameOriginOnly } from '../middleware/guards.js'
import { validate } from '../middleware/validate.js'
import { auth as schema } from '../validators/schemas.js'

const router = Router()

router.post('/login', authLimiter, validate(schema.login), auth.login)
router.post('/register', authLimiter, validate(schema.register), auth.register)
router.post('/refresh', sameOriginOnly, auth.refresh) // uses the httpOnly refresh cookie
router.post('/logout', sameOriginOnly, auth.logout)
router.get('/me', authenticate, auth.me)
router.post('/password', authenticate, validate(schema.password), auth.changePassword)

router.get('/oauth/providers', oauth.providers)
router.get('/oauth/:provider', validate(schema.oauth), oauth.start)
router.get('/oauth/:provider/callback', validate(schema.oauth), oauth.callback)

export default router
