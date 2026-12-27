import compress from '@fastify/compress';
import fastifyCookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: false,
      trustProxy: true,
      bodyLimit: 2 * 1024 * 1024, // 2MB max payload
      keepAliveTimeout: 65_000,
    }),
  );

  await app.register(fastifyCookie);
  await app.register(helmet, {
    contentSecurityPolicy: false,
  });
  await app.register(compress, {
    encodings: ['br', 'gzip', 'deflate'],
    threshold: 1024,
  });

  const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:8765')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  app.enableShutdownHooks();

  if (process.env.NODE_ENV !== 'production') {
    const swaggerCfg = new DocumentBuilder()
      .setTitle('Notiva API')
      .setDescription('High-concurrency NestJS + Fastify API for Notiva (10K concurrent users)')
      .setVersion('2.0')
      .addBearerAuth()
      .build();
    const doc = SwaggerModule.createDocument(app, swaggerCfg);
    SwaggerModule.setup('api/docs', app, doc);
  }

  const port = Number(process.env.PORT || 8765);
  const host = process.env.HOST || '0.0.0.0';
  await app.listen(port, host);
  logger.log(`Notiva NestJS + Fastify API listening on http://${host}:${port}`);
}

bootstrap();
