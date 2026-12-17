import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';
import { apararTexto } from './transformacoes';

export class CriarComentarioDto {
  @ApiProperty({
    description: 'Nome de quem comentou (não há login)',
    example: 'Samuel',
  })
  @Transform(apararTexto)
  @IsString({ message: 'autor deve ser uma string' })
  @IsNotEmpty({ message: 'autor é obrigatório' })
  autor!: string;

  @ApiProperty({
    description: 'Texto do comentário',
    example: 'Boa, dá pra usar o tema do Tailwind',
  })
  @Transform(apararTexto)
  @IsString({ message: 'texto deve ser uma string' })
  @IsNotEmpty({ message: 'texto é obrigatório' })
  texto!: string;
}
