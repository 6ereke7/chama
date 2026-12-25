// Runtime configuration. All secrets come from the environment (see .env.example),
// never from the repo — DOC/05-nonfunctional.md N-04.

export const env = {
  PORT: Number(process.env.PORT ?? 3000),
  DATABASE_URL: process.env.DATABASE_URL ?? '',
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? '',
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  CHAPA_SECRET_KEY: process.env.CHAPA_SECRET_KEY ?? '',
  CHAPA_WEBHOOK_SECRET: process.env.CHAPA_WEBHOOK_SECRET ?? '',
  APP_URL: process.env.APP_URL ?? 'http://localhost:5173',
}