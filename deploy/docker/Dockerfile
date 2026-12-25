# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /src/app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4177
ENV LAKE_ROOT=/app/corpus
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
COPY app/package.json app/package-lock.json ./app/
WORKDIR /app/app
RUN npm ci --omit=dev
COPY --from=build /src/app/dist ./dist
COPY corpus /app/corpus
COPY .docs /app/.docs
RUN sed -i 's/^#*SYS_UID_MAX.*/SYS_UID_MAX\t65532/' /etc/login.defs \
  && sed -i 's/^#*SYS_GID_MAX.*/SYS_GID_MAX\t65532/' /etc/login.defs \
  && useradd --system --uid 65532 --home /app hub \
  && chown -R 65532:65532 /app
USER 65532
EXPOSE 4177
CMD ["node", "dist/server/index.js"]
