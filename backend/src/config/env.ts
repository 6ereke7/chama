import { z } from 'zod'

const httpUrl = z.string().url().refine(
  (value) => ['http:', 'https:'].includes(new URL(value).protocol),
  'URL must use HTTP or HTTPS',
)

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.string().refine((value) => {
    try {
      const protocol = new URL(value).protocol
      return protocol === 'postgres:' || protocol === 'postgresql:'
    } catch {
      return false
    }
  },
    'DATABASE_URL must be a valid PostgreSQL connection URL',
  ),
  BETTER_AUTH_SECRET: z.string().trim().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: httpUrl.default('http://localhost:3000'),
  CHAPA_API_BASE_URL: httpUrl.default('https://api.chapa.global/v2'),
  CHAPA_SECRET_KEY: z.string().default(''),
  CHAPA_WEBHOOK_SECRET: z.string().default(''),
  CHAPA_WEBHOOK_AUTH_TYPE: z.enum(['signature', 'basic']).default('signature'),
  CHAPA_WEBHOOK_USERNAME: z.string().default(''),
  CHAPA_WEBHOOK_PASSWORD: z.string().default(''),
  APP_URL: httpUrl.default('http://localhost:5173'),
})

const result = environmentSchema.safeParse(process.env)

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n')
  throw new Error(`Invalid backend environment configuration:\n${details}`)
}

export const env = result.data