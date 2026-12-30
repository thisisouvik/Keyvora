FROM node:24.19.0-bookworm-slim@sha256:a9f5f7c91a432850b2a8a7797adf5eadb6c733ceed61167806cee7ea7fbc29df AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY LICENSE NOTICE ./

FROM base AS manifests
RUN npm install -g npm@11.17.0 --no-audit --no-fund
COPY package.json package-lock.json ./
COPY tools/disabled-hot-wallet/package.json tools/disabled-hot-wallet/
COPY apps/web/package.json apps/web/
COPY apps/cli/package.json apps/cli/
COPY apps/mcp/package.json apps/mcp/
COPY packages/sdk/package.json packages/sdk/

FROM manifests AS dependencies
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM dependencies AS build
COPY apps/web/ apps/web/
COPY db/discovery.ts db/
COPY packages/sdk/ packages/sdk/
COPY docs/assets/ docs/assets/
COPY evidence/phase4/ evidence/phase4/
RUN KEYVORA_CONTAINER=1 npm run build

FROM manifests AS tools-deps
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --workspace=@keyvora/mcp --no-audit --no-fund

FROM base AS tools
ENV NODE_ENV=production
COPY --from=tools-deps /app/node_modules ./node_modules
COPY packages/sdk/ packages/sdk/
COPY apps/mcp/ apps/mcp/
COPY apps/monitor/ apps/monitor/
COPY evidence/phase4/ evidence/phase4/
USER node
CMD ["node","apps/mcp/server.mjs"]

FROM tools AS importer
COPY --from=dependencies /app/node_modules/@neondatabase/serverless ./node_modules/@neondatabase/serverless
COPY db/ db/
CMD ["node","db/watch.mjs"]

FROM base AS web
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","apps/web/server.js"]
