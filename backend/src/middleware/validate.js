import { badRequest } from '../utils/ApiError.js'

const toApiError = (error) => {
  const issue = error.issues[0]
  const where = issue.path.join('.')
  return badRequest(where ? `${where}: ${issue.message}` : issue.message, error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
}

/**
 * validate({ body, query, params }) checks each part against a zod schema and
 * puts the cleaned values on req.valid.{body,query,params}.
 */
export const validate = (schemas) => (req, _res, next) => {
  const valid = {}
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue
    const result = schemas[part].safeParse(part === 'body' ? (req.body ?? {}) : req[part])
    if (!result.success) return next(toApiError(result.error))
    valid[part] = result.data
  }
  req.valid = valid
  next()
}
