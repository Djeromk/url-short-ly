# Dockerfile

# Базовый образ — Node.js 20 на Alpine (лёгкий Linux, ~5MB)
FROM node:20-alpine

# Рабочая директория внутри контейнера
WORKDIR /app

# Сначала копируем только package.json и устанавливаем зависимости
# Это отдельный слой — Docker кэширует его, если package.json не менялся
COPY package*.json ./
RUN npm install

# Потом копируем остальной код
COPY . .

# Собираем TypeScript в JavaScript
RUN npm run build

# Порт, который слушает приложение
EXPOSE 3000

# Команда запуска
CMD ["node", "dist/main"]
