FROM node:24-alpine
WORKDIR /app
COPY server.mjs ./
RUN mkdir logs && chown node:node logs
USER node
CMD ["node", "server.mjs"]
