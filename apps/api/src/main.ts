import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import type { EnvConfig } from './infrastructure/config/env.schema';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Logging estructurado (docs/01_SYSTEM_ARCHITECTURE.md §14) reemplaza al logger por defecto de Nest.
  app.useLogger(app.get(Logger));

  const config = app.get(ConfigService<EnvConfig, true>);

  app.use(helmet());
  app.enableCors({ origin: config.get('CORS_ORIGIN', { infer: true }), credentials: true });

  // Toda la API es el único punto de entrada a la lógica de negocio
  // (Filosofía API First, docs/01_SYSTEM_ARCHITECTURE.md §8) — se valida
  // de forma estricta y explícita, sin propiedades no declaradas.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.setGlobalPrefix('api');

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Bancora ERP/CRM Inmobiliario — API')
    .setDescription(
      'API del sistema de gestión inmobiliaria de Bancora Propiedades. ' +
        'Contrato estable y versionado (docs/01_SYSTEM_ARCHITECTURE.md §8).',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
}

void bootstrap();
