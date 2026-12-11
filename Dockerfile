# Build
FROM oven/bun:1.4.5-alpine AS builder
WORKDIR /app

# Copy lockfile and manifest
COPY package.json bun.lock bunfig.toml ./
RUN bun pm fetch --no-env-file

COPY . .

# Install from the warm cache only; fail if package.json and bun.lock drift apart
RUN bun install --offline --frozen-lockfile --no-env-file

# Build static site
RUN bun run build

# Final stage: serve the static output with a tiny dependency-free Bun server
# (scripts/preview-static.mjs). Vite preview is not used here: with the
# SvelteKit plugin it needs the .svelte-kit server build, and without it it
# soft-404s unknown paths as 200.
FROM oven/bun:1.4.5-alpine AS runtime
WORKDIR /app

COPY --from=builder /app/build ./build
COPY --from=builder /app/scripts/preview-static.mjs ./scripts/preview-static.mjs

# Preview server on 3000
EXPOSE 3000
ENV NODE_ENV=production

CMD ["bun", "scripts/preview-static.mjs"]
