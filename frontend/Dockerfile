# Этап сборки
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

# Собираем статические файлы
RUN npm run build

# Этап раздачи — лёгкий nginx для статики
FROM nginx:alpine

# Копируем собранные файлы в nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Конфиг nginx для корректной работы React Router
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
