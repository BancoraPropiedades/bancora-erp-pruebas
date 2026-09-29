import { setDefaultResultOrder } from 'node:dns';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import type { EnvConfig } from './infrastructure/config/env.schema';

// En Windows, el `fetch` global de Node prueba IPv6 antes de caer a IPv4
// (happy eyeballs) contra hosts que no lo soportan bien — medido en dev:
// ~40s de latencia contra la API de Gemini vs. <1s por curl. Forzar IPv4
// primero evita esa demora (afecta a GeminiService, infraestructura/gemini).
setDefaultResultOrder('ipv4first');

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  // En producción la API corre detrás del proxy de Render: `req.ip` es la
  // dirección que ese proxy vio. Un solo salto de confianza, no `true`: no
  // se confía en lo que el cliente pueda inyectar en X-Forwarded-For (quien
  // llame directo a Render no puede falsificar su IP para esquivar el límite
  // de intentos). A través del proxy de Vercel todos llegan con la IP de
  // Vercel, y LoginThrottlerGuard limita por cuenta (IP + email) igual.
  app.set('trust proxy', 1);

  // Logging estructurado (docs/01_SYSTEM_ARCHITECTURE.md §14) reemplaza al logger por defecto de Nest.
  app.useLogger(app.get(Logger));

  const config = app.get(ConfigService<EnvConfig, true>);

  app.use(helmet());
  // Requerido para leer las cookies HttpOnly de sesión (feat/auth-mvp,
  // hardening — docs/01_SYSTEM_ARCHITECTURE.md §15): `JwtStrategy` y
  // `POST /auth/refresh`/`logout` las leen vía `req.cookies`, no desde un
  // header `Authorization`.
  app.use(cookieParser());
  // `credentials: true` + `origin` explícito (nunca `*`) es lo único no
  // trivial que hace falta para que el navegador acepte una cookie
  // cross-origin en un fetch con `credentials: 'include'`. `CORS_ORIGIN`
  // ya viene parseado como lista (env.schema.ts) — soporta el dominio de
  // producción y los preview deploys de Vercel a la vez.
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
