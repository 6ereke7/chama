import type { Context } from 'hono'

type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: { message: string }[] } }

export function validationError<T>(result: ValidationResult<T>, c: Context) {
  if (result.success) return
  const message = result.error.issues.map((issue) => issue.message).join(' ')
  return c.json({
    error: { code: 'VALIDATION_ERROR', message },
  }, 400)
}
