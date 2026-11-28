# Build context : racine du dépôt (docker compose : context: .)
FROM node:22-alpine AS build
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY infra/gateway/nginx.conf /etc/nginx/conf.d/default.conf
COPY infra/gateway/proxy_params /etc/nginx/proxy_params
EXPOSE 80
