import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ComentarioRespostaDto } from './comentario-resposta.dto';

/** Modelo usado apenas para documentar a resposta no Swagger. */
export class IdeiaRespostaDto {
  @ApiProperty({ example: '676010a1f1c2b3a4d5e6f7a8' })
  _id!: string;

  @ApiProperty({ example: 'Modo escuro no Patrimônio' })
  titulo!: string;

  @ApiPropertyOptional({ example: 'Opção de tema escuro para quem usa o sistema o dia todo' })
  descricao?: string;

  @ApiProperty({ example: 'Gabriel' })
  autor!: string;

  @ApiProperty({ type: [String], example: ['front', 'ux'] })
  tags!: string[];

  @ApiProperty({ example: 3 })
  curtidas!: number;

  @ApiProperty({ type: [ComentarioRespostaDto] })
  comentarios!: ComentarioRespostaDto[];

  @ApiProperty({ example: '2026-12-16T09:00:00.000Z', description: 'Data gerada pela API (ISO 8601)' })
  criadoEm!: string;

  @ApiProperty({ example: '2026-12-16T10:00:00.000Z', description: 'Data gerada pela API (ISO 8601)' })
  atualizadoEm!: string;
}
