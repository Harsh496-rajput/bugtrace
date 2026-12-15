FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG API_BASE=http://api:4000
ENV API_BASE=$API_BASE
RUN npm run build
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
RUN chown -R node:node /app
USER node
EXPOSE 3000 4000
CMD ["npm","run","start"]
