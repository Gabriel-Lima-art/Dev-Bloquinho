import { ApiProperty } from '@nestjs/swagger';

/** Modelo usado apenas para documentar a resposta no Swagger. */
export class ComentarioRespostaDto {
  @ApiProperty({ example: '676010a1f1c2b3a4d5e6f7a9' })
  _id!: string;

  @ApiProperty({ example: 'Samuel' })
  autor!: string;

  @ApiProperty({ example: 'Boa, dá pra usar o tema do Tailwind' })
  texto!: string;

  @ApiProperty({ example: '2026-12-16T10:00:00.000Z', description: 'Data gerada pela API (ISO 8601)' })
  criadoEm!: string;
}
