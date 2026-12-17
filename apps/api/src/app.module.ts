import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { IdeiasModule } from './ideias/ideias.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Rodando via npm workspace, o cwd é apps/api: o .env fica na raiz do monorepo.
      envFilePath: ['.env', '../../.env'],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    IdeiasModule,
  ],
})
export class AppModule {}
