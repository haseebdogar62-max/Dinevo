import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { type AppConfig, loadEnv } from './config';

function parseTrustProxy(value: string): boolean | number {
  if (value === 'true') return true;
  if (value === 'false') return false;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : false;
}

/** The OpenAPI document of the running application (used by Swagger UI and by the export CLI). */
export function buildOpenApiDocument(app: NestExpressApplication) {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('CafeOS API')
      .setDescription(
        'Multi-tenant restaurant platform. Manual payment methods only: there is no payment gateway.',
      )
      .setVersion('1')
      .addBearerAuth()
      .build(),
  );
  return cleanupOpenApiDoc(document);
}

/** Builds the fully configured application. Used by main.ts and by the tests. */
export async function createApp(
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ app: NestExpressApplication; config: AppConfig }> {
  const config = loadEnv(env);
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(config), {
    bufferLogs: true,
    bodyParser: false,
    logger: config.nodeEnv === 'test' ? false : undefined,
  });
  if (config.nodeEnv !== 'test') app.useLogger(app.get(Logger));

  app.disable('x-powered-by');
  app.set('trust proxy', parseTrustProxy(config.trustProxy));
  app.use(helmet());
  // Request size limits (anything bigger is answered with 413 problem+json)
  app.useBodyParser('json', { limit: config.bodyLimit });
  app.useBodyParser('urlencoded', { limit: config.bodyLimit, extended: false });

  // Strict CORS: only the listed origins. Requests without an Origin header (mobile apps, curl) are not browser requests.
  app.enableCors({
    origin: (origin, callback) => callback(null, !origin || config.corsOrigins.includes(origin)),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id', 'RateLimit-Limit', 'RateLimit-Remaining', 'Retry-After'],
    credentials: true,
    maxAge: 600,
  });

  app.setGlobalPrefix('api', { exclude: ['health/live', 'health/ready'] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableShutdownHooks();

  if (config.swaggerEnabled) {
    SwaggerModule.setup('api/docs', app, buildOpenApiDocument(app));
  }
  return { app, config };
}
