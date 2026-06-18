FROM node:22-alpine AS base
WORKDIR /app

# API
FROM base AS api
COPY apps/api/package.json ./apps/api/
COPY package.json ./
RUN npm install --workspace=@pharmacy/api
COPY apps/api ./apps/api
WORKDIR /app/apps/api
RUN npx prisma generate
RUN npm run build
EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]

# Web
FROM base AS web
COPY apps/web/package.json ./apps/web/
COPY package.json ./
RUN npm install --workspace=@pharmacy/web
COPY apps/web ./apps/web
WORKDIR /app/apps/web
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
