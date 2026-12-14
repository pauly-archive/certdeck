FROM node:22-alpine AS web
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY cards.json index.html vite.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build/spring
COPY spring/pom.xml ./pom.xml
RUN mvn -B dependency:go-offline
COPY cards.json /build/cards.json
COPY spring/src ./src
COPY --from=web /web/dist/ ./src/main/resources/static/
RUN mvn -B package
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/spring/target/cards-1.0.0.jar app.jar
USER 10001:10001
EXPOSE 8000
ENTRYPOINT ["java","-jar","app.jar"]
