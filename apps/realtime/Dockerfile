FROM node:22-alpine AS base
WORKDIR /app
COPY package.json ./
COPY apps/realtime/package.json ./apps/realtime/
RUN npm install --workspace=apps/realtime --include-workspace-root=false
COPY apps/realtime ./apps/realtime
RUN npm run build -w apps/realtime
EXPOSE 4001
ENV NODE_ENV=production
CMD ["npm", "run", "start", "-w", "apps/realtime"]
