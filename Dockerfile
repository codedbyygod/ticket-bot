FROM node:20-alpine

WORKDIR /app

# Install dependencies for building native modules
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package*.json ./
COPY tsconfig.bot.json ./

RUN npm install

# Copy source code
COPY src ./src
COPY public ./public

# Build TypeScript (only bot, not Next.js)
RUN npm run build:bot

# Create directories
RUN mkdir -p /app/data/transcripts

# Expose HTTP server port
EXPOSE 8080

# Start the bot
CMD ["node", "dist/index.js"]
