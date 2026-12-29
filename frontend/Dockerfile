FROM oven/bun:1

# 1. Set a dedicated working directory
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY data/ ./data/
COPY public/ ./public/
COPY src/ ./src/
COPY index.html ./
COPY vite.config.ts ./

EXPOSE 5173

CMD ["bun", "run", "dev","--host"]
