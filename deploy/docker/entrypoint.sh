#!/bin/sh
set -eu

HOST="${FRONTEND_HOST:-127.0.0.1}"
PORT="${FRONTEND_PORT:-8012}"
API_BASE_URL="${FRONTEND_API_BASE_URL:-}"
BACKEND_UPSTREAM="${FRONTEND_BACKEND_UPSTREAM:-}"

case "$HOST" in
    *[!A-Za-z0-9.:_-]*)
        echo "Invalid FRONTEND_HOST: $HOST" >&2
        exit 1
        ;;
esac

case "$PORT" in
    ''|*[!0-9]*)
        echo "Invalid FRONTEND_PORT: $PORT" >&2
        exit 1
        ;;
esac

mkdir -p /tmp/nginx /tmp/nginx/client_temp /tmp/nginx/proxy_temp \
    /tmp/nginx/fastcgi_temp /tmp/nginx/uwsgi_temp /tmp/nginx/scgi_temp

# Escape backslashes and double quotes for safe JS string emission.
ESCAPED_API_BASE_URL=$(printf '%s' "$API_BASE_URL" | sed 's/\\/\\\\/g; s/"/\\"/g')
cat > /tmp/nginx/config.js <<EOF
window.__TLMC_CONFIG__ = {
  apiBaseUrl: "${ESCAPED_API_BASE_URL}",
};
EOF

BACKEND_PROXY_BLOCK=""
if [ -n "$BACKEND_UPSTREAM" ]; then
    case "$BACKEND_UPSTREAM" in
        *[!A-Za-z0-9.:/_-]*)
            echo "Invalid FRONTEND_BACKEND_UPSTREAM: $BACKEND_UPSTREAM" >&2
            exit 1
            ;;
    esac
    BACKEND_UPSTREAM="${BACKEND_UPSTREAM%/}"
    BACKEND_PROXY_BLOCK="
    location /api/ {
        proxy_pass ${BACKEND_UPSTREAM}/api/;
        proxy_set_header Host \$http_host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location = /healthz {
        proxy_pass ${BACKEND_UPSTREAM}/healthz;
        proxy_set_header Host \$http_host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }"
fi

cat > /tmp/nginx/http.conf <<EOF
server {
    listen ${HOST}:${PORT};
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

    location = /frontend-healthz {
        default_type application/json;
        return 200 '{"status":"ok","service":"tlmc-autoresolver-dashboard-frontend"}\n';
    }

    location = /config.js {
        alias /tmp/nginx/config.js;
        default_type application/javascript;
        add_header Cache-Control "no-store, max-age=0" always;
    }

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable" always;
        try_files \$uri =404;
    }
${BACKEND_PROXY_BLOCK}

    location = /index.html {
        add_header Cache-Control "no-cache" always;
        try_files \$uri =404;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

exec nginx -g 'daemon off;'
