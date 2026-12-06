FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY server ./server
COPY shared ./shared
COPY scripts/certs.sh scripts/health.mjs ./scripts/
COPY test ./test
COPY local/rules.mjs ./local/rules.mjs
RUN mkdir data && chown node:node data
USER node
EXPOSE 8443
CMD ["sh", "-c", "sh scripts/certs.sh && exec node server/main.js"]
