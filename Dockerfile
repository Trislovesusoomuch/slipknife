# Slipknife: the game and its multiplayer server in one small container
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY package.json index.html style.css ./
COPY js ./js
COPY tex ./tex
COPY server ./server
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s CMD wget -qO- http://127.0.0.1:$PORT/healthz || exit 1
CMD ["node", "server/index.mjs"]
