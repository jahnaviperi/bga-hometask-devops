# syntax=docker/dockerfile:1

FROM node:20-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS deps
RUN npm ci

FROM deps AS test
COPY . .
RUN npm test

FROM base AS production-deps
RUN npm ci --omit=dev

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001 \
    P2P_PORT=6001 \
    DIFFICULTY=2

COPY --from=production-deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src

EXPOSE 3001 6001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||3001)+'/chain/length',(r)=>{process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1))"

USER node
CMD ["node", "src/index.js"]
