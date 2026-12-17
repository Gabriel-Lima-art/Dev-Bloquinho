import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Comentario, ComentarioSchema } from './comentario.schema';

export type IdeiaDocument = HydratedDocument<Ideia>;

@Schema({
  collection: 'ideias',
  // Datas geradas pela API (Mongoose preenche na criação e em saves).
  timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' },
  versionKey: false,
})
export class Ideia {
  @Prop({ type: String, required: true, trim: true, maxlength: 80 })
  titulo!: string;

  @Prop({ type: String, trim: true, maxlength: 500, required: false })
  descricao?: string;

  @Prop({ type: String, required: true, trim: true })
  autor!: string;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ type: Number, default: 0, min: 0 })
  curtidas!: number;

  @Prop({ type: [ComentarioSchema], default: [] })
  comentarios!: Comentario[];
}

export const IdeiaSchema = SchemaFactory.createForClass(Ideia);

// Índice multikey: o MongoDB indexa cada elemento do array `tags`.
// Atende ao filtro GET /ideias?tag=...
IdeiaSchema.index({ tags: 1 });
