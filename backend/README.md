# backend

To install dependencies:

```bash
bun install
```

Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `BETTER_AUTH_SECRET`.

To run (with auto-reload):

```bash
bun run dev
```

Or without watch mode:

```bash
bun run start
```

To type check:

```bash
bun run typecheck
```

Database schema/migrations:

```bash
bun run db:generate   # generate SQL migration from src/db/*.ts
bun run db:push       # push schema to DATABASE_URL
```

Run `bun fmt` to format the code.

This project was created using `bun init` in bun v1.4.5. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
