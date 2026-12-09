import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });

  app.use(cookieParser());
  app.enableShutdownHooks();
  app.set('trust proxy', 1);

  const prefix = process.env.API_PREFIX ?? 'api/v1';
  app.setGlobalPrefix(prefix);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // The global filter/interceptor are also registered through DI in
  // AppModule so unit tests get the same contract; registering them here
  // keeps direct NestFactory instantiation consistent.
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin:
      configuredOrigins.length === 0 || configuredOrigins.includes('*')
        ? true
        : configuredOrigins,
    credentials: true,
    exposedHeaders: ['x-request-id'],
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Selaura Unified API')
    .setDescription(
      'Core identity/tenancy, Campus Ops, LMS and Prep APIs for the Selaura platform.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addGlobalParameters({
      name: 'x-institution-id',
      in: 'header',
      required: false,
      description: 'Active institution for multi-campus accounts',
    })
    .build();
  SwaggerModule.setup(
    'docs',
    app,
    SwaggerModule.createDocument(app, swaggerConfig),
  );

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '0.0.0.0';
  await app.listen(port, host);
  Logger.log(`Selaura API listening on http://${host}:${port}/${prefix}`, 'Bootstrap');
  Logger.log(`Swagger UI at http://${host}:${port}/docs`, 'Bootstrap');
}

bootstrap().catch((error) => {
  Logger.error('Failed to start Selaura API', error instanceof Error ? error.stack : String(error), 'Bootstrap');
  process.exit(1);
});
