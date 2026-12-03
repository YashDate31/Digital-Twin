# Unified Cloud Run Container: Vite React Digital Twin + Express/SQLite/WS Ops Hub
FROM node:24-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app/backend
ENV NODE_ENV=production
ENV PORT=8080

COPY backend/package*.json ./
RUN npm ci --omit=dev

COPY backend/src ./src
COPY docs /app/docs
COPY frontend/src/data/pune_fob.json /app/frontend/src/data/pune_fob.json
COPY --from=frontend-builder /app/frontend/dist ./public

EXPOSE 8080
CMD ["node", "--no-warnings", "src/server.js"]
