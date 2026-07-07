# Stage 1: build the React app
# (build context is the repo root - see docker-compose.yml)
FROM node:20-slim AS build

WORKDIR /app

COPY client/package*.json ./
RUN npm install --legacy-peer-deps

COPY client/ ./
# Same-origin in production: nginx serves the app and proxies the API
ENV REACT_APP_SERVER_URL=""
RUN npm run build

# Stage 2: serve the static build behind nginx, which also reverse-proxies
# /auth and /socket.io (with the WebSocket upgrade handshake) to the backend
FROM nginx:1.27-alpine

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html

EXPOSE 80
