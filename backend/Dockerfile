FROM oven/bun:1

# 1. Set a dedicated working directory
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY drizzle/ ./drizzle/
COPY src/ ./src/
COPY uploads/ ./uploads/
COPY index.ts ./

EXPOSE 3000

CMD ["bun", "run", "dev"]
