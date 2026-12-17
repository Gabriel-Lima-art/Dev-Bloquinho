import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Dev Bloquinho API')
    .setDescription(
      'API REST do mural de ideias do time de desenvolvimento. Não há login: o autor de uma ideia ou comentário é apenas um nome digitado.',
    )
    .setVersion('1.0')
    .addTag('ideias', 'Ideias do mural: criação, listagem, curtidas, comentários e exclusão')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const configService = app.get(ConfigService);
  const port = Number(configService.get('PORT') ?? 3000);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
