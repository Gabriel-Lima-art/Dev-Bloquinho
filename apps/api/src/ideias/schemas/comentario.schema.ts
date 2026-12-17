import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

/**
 * Comentário embutido no documento da ideia.
 * O `_id` é gerado automaticamente pelo Mongoose e fica disponível na resposta
 * (útil para uma futura remoção de comentário por id).
 */
@Schema({ _id: true })
export class Comentario {
  @Prop({ type: String, required: true, trim: true })
  autor!: string;

  @Prop({ type: String, required: true, trim: true })
  texto!: string;

  /** Gerado pela API no momento em que o comentário é adicionado. */
  @Prop({ type: Date, required: true })
  criadoEm!: Date;
}

export const ComentarioSchema = SchemaFactory.createForClass(Comentario);
