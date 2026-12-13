# Build statica con Vite, poi servita da nginx (che inoltra /api al backend).
FROM node:22-alpine AS build

WORKDIR /app

# Prima solo le dipendenze: se cambia il codice ma non package.json,
# Docker riusa questo strato e la build è immediata.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
