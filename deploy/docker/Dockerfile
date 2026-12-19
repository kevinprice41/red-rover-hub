# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /src/app
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4177
ENV LAKE_ROOT=/app/corpus
COPY app/package.json app/package-lock.json ./app/
WORKDIR /app/app
RUN npm ci --omit=dev
COPY --from=build /src/app/dist ./dist
COPY corpus /app/corpus
COPY .docs /app/.docs
RUN useradd --system --uid 65532 --home /app hub \
  && chown -R 65532:65532 /app
USER 65532
EXPOSE 4177
CMD ["node", "dist/server/index.js"]
