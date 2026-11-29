# syntax=docker/dockerfile:1.7
# Single container: Node API + WebSockets, serving the built React app.
# Built by Cloud Build, stored in Artifact Registry, run on Cloud Run.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_CAFE_SLUG=third-wave-sample
ENV VITE_CAFE_SLUG=${VITE_CAFE_SLUG}
RUN npm run build -w web && npm run build -w server

# Production dependencies only (prune devDependencies in place).
FROM build AS prod-deps
RUN npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=8080 \
    WEB_DIST=/app/web/dist
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/prisma ./server/prisma
COPY --from=build /app/web/package.json ./web/package.json
COPY --from=build /app/web/dist ./web/dist
USER node
EXPOSE 8080
CMD ["node", "server/dist/index.js"]
