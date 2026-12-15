FROM node:22-bookworm-slim

WORKDIR /app

# The server uses only Node built-ins. dist includes the Vite build and public assets.
COPY server ./server
COPY dist ./dist

ENV NODE_ENV=production \
    PORT=4700 \
    HOST=0.0.0.0 \
    MUTA_HOME=/data \
    MUTA_DATA=/data \
    OLLAMA_URL=http://ollama:11434

RUN mkdir -p /data && chown -R node:node /app /data
USER node

EXPOSE 4700
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4700/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.mjs"]
