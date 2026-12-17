import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdeiasController } from './ideias.controller';
import { IdeiasService } from './ideias.service';
import { Ideia, IdeiaSchema } from './schemas/ideia.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: Ideia.name, schema: IdeiaSchema }])],
  controllers: [IdeiasController],
  providers: [IdeiasService],
})
export class IdeiasModule {}
