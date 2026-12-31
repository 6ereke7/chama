# Chama frontend

Authentication requests live in `src/api/` and use the shared Axios client
there to call the backend Better Auth API at `/api/auth`.
When using Vite, `/api` is proxied to `http://localhost:3000` by default. Set
`VITE_API_PROXY_TARGET` to change that backend origin. Start the backend first,
with its required `DATABASE_URL` and `BETTER_AUTH_SECRET` configured.

Sign-in, sign-up, session restoration, and sign-out use server-managed sessions;
user records and passwords are not stored in frontend localStorage. Protected
frontend routes wait until the server session check completes.

Install dependencies and run the app:

```bash
bun install
bun run dev
```
