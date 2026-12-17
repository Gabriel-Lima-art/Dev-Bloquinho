import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CriarComentarioDto } from './dto/criar-comentario.dto';
import { CriarIdeiaDto } from './dto/criar-ideia.dto';
import { Ideia, IdeiaDocument } from './schemas/ideia.schema';

const FORMATO_OBJECT_ID = /^[a-f\d]{24}$/i;
const ORDEM_PADRAO = { criadoEm: -1, _id: -1 } as const;

@Injectable()
export class IdeiasService {
  constructor(
    @InjectModel(Ideia.name) private readonly ideiaModel: Model<Ideia>,
  ) {}

  async criar(dto: CriarIdeiaDto): Promise<IdeiaDocument> {
    // curtidas e comentarios são definidos aqui (nunca aceitos do cliente).
    return this.ideiaModel.create({
      titulo: dto.titulo,
      ...(dto.descricao !== undefined ? { descricao: dto.descricao } : {}),
      autor: dto.autor,
      tags: this.normalizarTags(dto.tags),
      curtidas: 0,
      comentarios: [],
    });
  }

  async listar(tag?: string): Promise<IdeiaDocument[]> {
    const tagNormalizada = tag?.trim().toLowerCase();
    const filtro = tagNormalizada ? { tags: tagNormalizada } : {};

    return this.ideiaModel
      .find(filtro)
      .sort({ ...ORDEM_PADRAO })
      .exec();
  }

  async curtir(id: string): Promise<IdeiaDocument> {
    this.garantirIdValido(id);

    const agora = new Date();
    const ideia = await this.ideiaModel
      .findByIdAndUpdate(
        id,
        // Operadores atômicos: o MongoDB altera apenas estes campos no documento existente.
        { $inc: { curtidas: 1 }, $set: { atualizadoEm: agora } },
        { new: true, timestamps: false },
      )
      .exec();

    if (!ideia) {
      throw this.naoEncontrada(id);
    }

    return ideia;
  }

  async comentar(id: string, dto: CriarComentarioDto): Promise<IdeiaDocument> {
    this.garantirIdValido(id);

    const agora = new Date();
    const ideia = await this.ideiaModel
      .findByIdAndUpdate(
        id,
        {
          // $push adiciona um único item ao array sem regravar o documento inteiro.
          $push: {
            comentarios: {
              _id: new Types.ObjectId(),
              autor: dto.autor,
              texto: dto.texto,
              criadoEm: agora,
            },
          },
          $set: { atualizadoEm: agora },
        },
        { new: true, timestamps: false, runValidators: true },
      )
      .exec();

    if (!ideia) {
      throw this.naoEncontrada(id);
    }

    return ideia;
  }

  async remover(id: string): Promise<void> {
    this.garantirIdValido(id);

    // Os comentários ficam dentro do documento: excluir a ideia já os exclui junto.
    const ideia = await this.ideiaModel.findByIdAndDelete(id).exec();

    if (!ideia) {
      throw this.naoEncontrada(id);
    }
  }

  /** Minúsculas, sem espaços nas pontas, sem itens vazios e sem repetição (preserva a ordem). */
  private normalizarTags(tags: string[] = []): string[] {
    const normalizadas = tags
      .map((tag) => tag.trim().toLowerCase())
      .filter((tag) => tag.length > 0);

    return [...new Set(normalizadas)];
  }

  /**
   * Id fora do formato ObjectId (24 hexadecimais) não é um 400: pela regra do escopo
   * é tratado como ideia inexistente (404), sem deixar o Mongoose lançar CastError.
   */
  private garantirIdValido(id: string): void {
    if (!FORMATO_OBJECT_ID.test(id)) {
      throw this.naoEncontrada(id);
    }
  }

  private naoEncontrada(id: string): NotFoundException {
    return new NotFoundException(`Ideia com id "${id}" não encontrada`);
  }
}
