import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { apararTags, apararTexto } from './transformacoes';

export class CriarIdeiaDto {
  @ApiProperty({
    description: 'Título da ideia',
    maxLength: 80,
    example: 'Modo escuro no Patrimônio',
  })
  @Transform(apararTexto)
  @IsString({ message: 'titulo deve ser uma string' })
  @IsNotEmpty({ message: 'titulo é obrigatório' })
  @MaxLength(80, { message: 'titulo deve ter no máximo 80 caracteres' })
  titulo!: string;

  @ApiPropertyOptional({
    description: 'Descrição opcional da ideia',
    maxLength: 500,
    example: 'Opção de tema escuro para quem usa o sistema o dia todo',
  })
  @ValidateIf((_, valor) => valor !== undefined)
  @Transform(apararTexto)
  @IsString({ message: 'descricao deve ser uma string' })
  @MaxLength(500, { message: 'descricao deve ter no máximo 500 caracteres' })
  descricao?: string;

  @ApiProperty({
    description: 'Nome de quem publicou (não há login)',
    example: 'Gabriel',
  })
  @Transform(apararTexto)
  @IsString({ message: 'autor deve ser uma string' })
  @IsNotEmpty({ message: 'autor é obrigatório' })
  autor!: string;

  @ApiPropertyOptional({
    description:
      'Tags da ideia. São salvas em minúsculas, sem espaços nas pontas e sem repetição. Tag vazia é inválida.',
    type: [String],
    example: ['front', 'ux'],
  })
  @ValidateIf((_, valor) => valor !== undefined)
  @IsArray({ message: 'tags deve ser um array de strings' })
  @Transform(apararTags)
  @IsString({ each: true, message: 'cada tag deve ser uma string' })
  @IsNotEmpty({ each: true, message: 'tag não pode ser vazia' })
  tags?: string[];
}
