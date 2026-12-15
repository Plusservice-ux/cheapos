# Cheapos: static PWA + API + deals pipeline in one container.
FROM node:20-bookworm-slim
# Chromium is only used to read JS-only deal pages during the refresh job.
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-liberation ca-certificates && rm -rf /var/lib/apt/lists/*
ENV CHROME_PATH=/usr/bin/chromium NODE_ENV=production PORT=8080 DATA_DIR=/app/data
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund || true
COPY . .
EXPOSE 8080
# REFRESH_EVERY_HOURS=12 makes the web service refresh deals itself; or run "npm run refresh" from a cron job.
CMD ["node", "server/server.js"]
