# Express + Socket.io backend
FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

# JSON data store lives here; mounted as a volume in docker-compose
ENV DATA_DIR=/app/data

EXPOSE 8000

CMD ["node", "index.js"]
