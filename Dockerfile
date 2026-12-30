FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --chown=10001:10001 server/target/rg-1.0/rekindgrid-1.0.0.jar /app/store.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=70","-jar","/app/store.jar"]
