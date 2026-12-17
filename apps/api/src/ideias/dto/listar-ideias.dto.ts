import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, ValidateIf } from 'class-validator';
import { apararTexto } from './transformacoes';

export class ListarIdeiasDto {
  @ApiPropertyOptional({
    description:
      'Filtra as ideias que possuem a tag informada. A comparação ignora maiúsculas/minúsculas. Tag vazia é inválida.',
    example: 'front',
  })
  @ValidateIf((_, valor) => valor !== undefined)
  @Transform(apararTexto)
  @IsString({ message: 'tag deve ser uma string' })
  @IsNotEmpty({ message: 'tag não pode ser vazia' })
  tag?: string;
}
