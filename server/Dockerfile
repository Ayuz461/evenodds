FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Node 24 runs TypeScript files directly, so there is no build step.
COPY src ./src

# Do not run the app as root.
USER node

# The commit ID this image was built from. /health reports it.
ARG COMMIT=dev
ENV COMMIT=$COMMIT NODE_ENV=production

EXPOSE 8000
CMD ["node", "src/main.ts"]
