import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { LoggerModule } from 'nestjs-pino';
import { ZodValidationPipe } from 'nestjs-zod';
import { MailerModule, ProblemFilter, RateLimitModule, RedisModule } from './common';
import { type AppConfig, ConfigModule } from './config';
import { DatabaseModule } from './database';
import { AuditModule } from './modules/audit';
import { AuthModule } from './modules/auth';
import { BranchesModule } from './modules/branches';
import { HealthModule } from './modules/health';
import { MembershipsModule } from './modules/memberships';
import { TenantsModule } from './modules/tenants';
import { UsersModule } from './modules/users';

const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;

@Module({})
export class AppModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        LoggerModule.forRoot({
          pinoHttp: {
            level: config.logLevel,
            autoLogging: config.nodeEnv !== 'test',
            // Request id: accept a sane incoming id, otherwise generate one. Always echoed in the response.
            genReqId: (req, res) => {
              const incoming = req.headers['x-request-id'];
              const id =
                typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
              res.setHeader('x-request-id', id);
              return id;
            },
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'res.headers["set-cookie"]',
              ],
              censor: '[redacted]',
            },
            serializers: {
              req: (req: { id: string; method: string; url: string }) => ({
                id: req.id,
                method: req.method,
                url: req.url.split('?')[0],
              }),
            },
          },
        }),
        DatabaseModule,
        RedisModule,
        RateLimitModule,
        MailerModule,
        AuditModule,
        AuthModule,
        UsersModule,
        TenantsModule,
        BranchesModule,
        MembershipsModule,
        HealthModule,
      ],
      providers: [
        { provide: APP_FILTER, useClass: ProblemFilter },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
      ],
    };
  }
}
