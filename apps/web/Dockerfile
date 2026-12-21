FROM node:22-alpine AS base
WORKDIR /app
COPY package.json ./
COPY apps/web/package.json ./apps/web/
COPY apps/realtime/package.json ./apps/realtime/
RUN npm install --workspace=apps/web --include-workspace-root=false
COPY apps/web ./apps/web
RUN npm run db:generate -w apps/web && npm run build -w apps/web
EXPOSE 3000
ENV NODE_ENV=production
CMD ["npm", "run", "start", "-w", "apps/web"]
