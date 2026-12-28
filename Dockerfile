FROM node:24-alpine

ENV NODE_ENV=production IN_DOCKER=1 DATA_DIR=/data PORT=8080 TZ=America/Sao_Paulo
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY web ./web

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8080/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

# Liga como root só para acertar o dono de /data; em seguida o próprio programa vira o usuário 1000.
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
