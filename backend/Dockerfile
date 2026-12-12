FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
RUN mvn -B -ntp verify

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY --from=build /build/target/roomkhojo-api-0.1.0.jar /app/app.jar
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=65 -XX:+ExitOnOutOfMemoryError"
ENV COOKIE_SECURE=true UPLOAD_DIR=/var/data/uploads
EXPOSE 10000
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
