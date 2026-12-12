FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

RUN npm run install:all

COPY backend ./backend
COPY frontend ./frontend

RUN npm run build --prefix frontend

ENV NODE_ENV=production
EXPOSE 5000

CMD ["npm", "start"]
