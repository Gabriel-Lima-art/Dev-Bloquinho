import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { CriarComentarioDto } from './dto/criar-comentario.dto';
import { CriarIdeiaDto } from './dto/criar-ideia.dto';
import { IdeiasService } from './ideias.service';
import { Ideia } from './schemas/ideia.schema';

const ID_VALIDO = '676010a1f1c2b3a4d5e6f7a8';

describe('IdeiasService', () => {
  let service: IdeiasService;

  const exec = jest.fn();
  const sort = jest.fn();
  const find = jest.fn();
  const findByIdAndUpdate = jest.fn();
  const findByIdAndDelete = jest.fn();
  const create = jest.fn();

  const ideiaModelMock = { find, findByIdAndUpdate, findByIdAndDelete, create };

  beforeEach(async () => {
    jest.clearAllMocks();

    // Encadeamento das queries do Mongoose: find().sort().exec() e findByIdAndUpdate().exec()
    sort.mockReturnValue({ exec });
    find.mockReturnValue({ sort });
    findByIdAndUpdate.mockReturnValue({ exec });
    findByIdAndDelete.mockReturnValue({ exec });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IdeiasService,
        { provide: getModelToken(Ideia.name), useValue: ideiaModelMock },
      ],
    }).compile();

    service = module.get<IdeiasService>(IdeiasService);
  });

  describe('criar', () => {
    it('normaliza as tags (trim, minúsculas, sem repetição) e inicia com 0 curtidas e nenhum comentário', async () => {
      const criada = { _id: ID_VALIDO, titulo: 'Modo escuro no Patrimônio' };
      create.mockResolvedValue(criada);

      const dto: CriarIdeiaDto = {
        titulo: 'Modo escuro no Patrimônio',
        descricao: 'Opção de tema escuro',
        autor: 'Gabriel',
        tags: [' Front ', 'front', 'UX', 'ux', '  '],
      };

      await expect(service.criar(dto)).resolves.toBe(criada);

      expect(create).toHaveBeenCalledWith({
        titulo: 'Modo escuro no Patrimônio',
        descricao: 'Opção de tema escuro',
        autor: 'Gabriel',
        tags: ['front', 'ux'],
        curtidas: 0,
        comentarios: [],
      });
    });

    it('omite descricao quando não é enviada e usa tags vazias por padrão', async () => {
      const criada = { _id: ID_VALIDO };
      create.mockResolvedValue(criada);

      await service.criar({ titulo: 'Ideia sem descrição', autor: 'Gabriel' });

      expect(create).toHaveBeenCalledWith({
        titulo: 'Ideia sem descrição',
        autor: 'Gabriel',
        tags: [],
        curtidas: 0,
        comentarios: [],
      });
    });
  });

  describe('listar', () => {
    it('sem tag, busca todos e ordena da mais nova para a mais antiga (desempate por _id)', async () => {
      const ideias = [{ _id: ID_VALIDO, titulo: 'Mais nova' }];
      exec.mockResolvedValue(ideias);

      await expect(service.listar()).resolves.toBe(ideias);

      expect(find).toHaveBeenCalledWith({});
      expect(sort).toHaveBeenCalledWith({ criadoEm: -1, _id: -1 });
      expect(exec).toHaveBeenCalledTimes(1);
    });

    it('com tag, normaliza (trim + minúsculas) e filtra pelo array tags', async () => {
      exec.mockResolvedValue([]);

      await service.listar('  FRONT  ');

      expect(find).toHaveBeenCalledWith({ tags: 'front' });
      expect(sort).toHaveBeenCalledWith({ criadoEm: -1, _id: -1 });
    });
  });

  describe('curtir', () => {
    it('soma 1 com $inc, atualiza atualizadoEm com $set e devolve o documento atualizado (new: true)', async () => {
      const atualizada = { _id: ID_VALIDO, curtidas: 4 };
      exec.mockResolvedValue(atualizada);

      await expect(service.curtir(ID_VALIDO)).resolves.toBe(atualizada);

      expect(findByIdAndUpdate).toHaveBeenCalledTimes(1);
      const [id, update, options] = findByIdAndUpdate.mock.calls[0];
      expect(id).toBe(ID_VALIDO);
      expect(update).toEqual({
        $inc: { curtidas: 1 },
        $set: { atualizadoEm: expect.any(Date) },
      });
      expect(options).toEqual({ new: true, timestamps: false });
    });

    it('lança NotFoundException para id em formato inválido sem consultar o banco', async () => {
      await expect(service.curtir('id-invalido')).rejects.toBeInstanceOf(NotFoundException);

      expect(findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('lança NotFoundException quando o id é válido mas a ideia não existe', async () => {
      exec.mockResolvedValue(null);

      await expect(service.curtir(ID_VALIDO)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('comentar', () => {
    it('adiciona o comentário com $push, criadoEm gerado pela API e atualiza atualizadoEm', async () => {
      const atualizada = { _id: ID_VALIDO };
      exec.mockResolvedValue(atualizada);

      const dto: CriarComentarioDto = {
        autor: 'Samuel',
        texto: 'Boa, dá pra usar o tema do Tailwind',
      };

      await expect(service.comentar(ID_VALIDO, dto)).resolves.toBe(atualizada);

      expect(findByIdAndUpdate).toHaveBeenCalledTimes(1);
      const [id, update, options] = findByIdAndUpdate.mock.calls[0];
      expect(id).toBe(ID_VALIDO);
      expect(update.$set.atualizadoEm).toBeInstanceOf(Date);
      expect(update.$push.comentarios).toEqual({
        _id: expect.anything(),
        autor: 'Samuel',
        texto: 'Boa, dá pra usar o tema do Tailwind',
        criadoEm: update.$set.atualizadoEm,
      });
      expect(update.$push.comentarios.criadoEm).toBeInstanceOf(Date);
      expect(options).toEqual({ new: true, timestamps: false, runValidators: true });
    });

    it('lança NotFoundException para id em formato inválido sem consultar o banco', async () => {
      const dto: CriarComentarioDto = { autor: 'Samuel', texto: 'Comentário' };

      await expect(service.comentar('id-invalido', dto)).rejects.toBeInstanceOf(NotFoundException);

      expect(findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('lança NotFoundException quando o id é válido mas a ideia não existe', async () => {
      exec.mockResolvedValue(null);
      const dto: CriarComentarioDto = { autor: 'Samuel', texto: 'Comentário' };

      await expect(service.comentar(ID_VALIDO, dto)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remover', () => {
    it('exclui a ideia (e seus comentários embutidos) e não devolve conteúdo', async () => {
      exec.mockResolvedValue({ _id: ID_VALIDO });

      await expect(service.remover(ID_VALIDO)).resolves.toBeUndefined();

      expect(findByIdAndDelete).toHaveBeenCalledWith(ID_VALIDO);
      expect(exec).toHaveBeenCalledTimes(1);
    });

    it('lança NotFoundException para id em formato inválido sem consultar o banco', async () => {
      await expect(service.remover('id-invalido')).rejects.toBeInstanceOf(NotFoundException);

      expect(findByIdAndDelete).not.toHaveBeenCalled();
    });

    it('lança NotFoundException quando o id é válido mas a ideia não existe', async () => {
      exec.mockResolvedValue(null);

      await expect(service.remover(ID_VALIDO)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
