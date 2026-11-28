FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node package.json server.js ./
COPY --chown=node:node public ./public
COPY --chown=node:node src ./src
USER node
EXPOSE 3000
CMD ["node", "server.js"]
