FROM node:24-alpine AS builder

WORKDIR /build

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN npm run build


FROM nginx:1.31-alpine

ENV FRONTEND_HOST=127.0.0.1 \
    FRONTEND_PORT=8012 \
    FRONTEND_API_BASE_URL="" \
    FRONTEND_BACKEND_UPSTREAM=""

RUN if ! getent group 1000 >/dev/null 2>&1; then addgroup -g 1000 -S appuser; fi \
    && GROUP_NAME="$(getent group 1000 | cut -d: -f1)" \
    && if ! getent passwd 1000 >/dev/null 2>&1; then adduser -u 1000 -S -G "$GROUP_NAME" appuser; fi \
    && rm -f /etc/nginx/conf.d/default.conf \
    && mkdir -p /app /tmp/nginx /usr/share/nginx/html \
    && chown -R 1000:1000 /app /tmp/nginx /usr/share/nginx/html

COPY deploy/docker/nginx.conf /etc/nginx/nginx.conf
COPY deploy/docker/entrypoint.sh /app/entrypoint.sh
COPY --from=builder /build/dist /usr/share/nginx/html

RUN chmod 0755 /app/entrypoint.sh \
    && chown -R 1000:1000 /app /usr/share/nginx/html

USER 1000:1000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${FRONTEND_PORT:-8012}/frontend-healthz" || exit 1

ENTRYPOINT ["/app/entrypoint.sh"]
