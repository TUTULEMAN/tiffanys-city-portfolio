FROM node:22-alpine
WORKDIR /app
COPY package.json worker.mjs ./
USER node
CMD ["node", "worker.mjs"]
