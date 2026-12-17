import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CriarComentarioDto } from './dto/criar-comentario.dto';
import { CriarIdeiaDto } from './dto/criar-ideia.dto';
import { IdeiaRespostaDto } from './dto/ideia-resposta.dto';
import { ListarIdeiasDto } from './dto/listar-ideias.dto';
import { IdeiasService } from './ideias.service';

const EXEMPLO_ID = '676010a1f1c2b3a4d5e6f7a8';

@ApiTags('ideias')
@Controller('ideias')
export class IdeiasController {
  constructor(private readonly ideiasService: IdeiasService) {}

  @Post()
  @ApiOperation({
    summary: 'Cria uma ideia',
    description:
      'Cria uma ideia com 0 curtidas e nenhum comentário. Campos como curtidas, comentarios, criadoEm, atualizadoEm, _id ou desconhecidos não podem ser enviados (400).',
  })
  @ApiCreatedResponse({ description: 'Ideia criada', type: IdeiaRespostaDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos no corpo; a mensagem indica o que está errado' })
  criar(@Body() dto: CriarIdeiaDto) {
    return this.ideiasService.criar(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Lista as ideias',
    description:
      'Lista todas as ideias da mais nova para a mais antiga. Com ?tag=, lista só as ideias que possuem a tag (comparação sem diferenciar maiúsculas/minúsculas; usa o índice de tags).',
  })
  @ApiQuery({ name: 'tag', required: false, example: 'front' })
  @ApiOkResponse({ description: 'Array de ideias', type: [IdeiaRespostaDto] })
  @ApiBadRequestResponse({ description: 'Tag inválida (vazia, repetida ou de tipo inesperado)' })
  listar(@Query() query: ListarIdeiasDto) {
    return this.ideiasService.listar(query.tag);
  }

  @Patch(':id/curtir')
  @ApiOperation({
    summary: 'Curtir uma ideia',
    description: 'Soma 1 em curtidas usando o operador atômico $inc e devolve a ideia atualizada.',
  })
  @ApiParam({ name: 'id', description: 'ObjectId da ideia (24 hexadecimais)', example: EXEMPLO_ID })
  @ApiOkResponse({ description: 'Ideia atualizada', type: IdeiaRespostaDto })
  @ApiNotFoundResponse({ description: 'Id inválido ou ideia inexistente' })
  curtir(@Param('id') id: string) {
    return this.ideiasService.curtir(id);
  }

  @Post(':id/comentarios')
  @ApiOperation({
    summary: 'Adiciona um comentário a uma ideia',
    description:
      'Adiciona o comentário com $push (criadoEm gerado pela API) e devolve a ideia atualizada. Campos extras no corpo, como criadoEm ou _id, são rejeitados (400).',
  })
  @ApiParam({ name: 'id', description: 'ObjectId da ideia (24 hexadecimais)', example: EXEMPLO_ID })
  @ApiCreatedResponse({ description: 'Ideia atualizada com o novo comentário', type: IdeiaRespostaDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos no corpo; a mensagem indica o que está errado' })
  @ApiNotFoundResponse({ description: 'Id inválido ou ideia inexistente' })
  comentar(@Param('id') id: string, @Body() dto: CriarComentarioDto) {
    return this.ideiasService.comentar(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Exclui uma ideia e seus comentários',
    description: 'Exclui o documento da ideia; como os comentários são embutidos, eles são excluídos junto.',
  })
  @ApiParam({ name: 'id', description: 'ObjectId da ideia (24 hexadecimais)', example: EXEMPLO_ID })
  @ApiNoContentResponse({ description: 'Ideia excluída, sem corpo na resposta' })
  @ApiNotFoundResponse({ description: 'Id inválido ou ideia inexistente' })
  async remover(@Param('id') id: string): Promise<void> {
    await this.ideiasService.remover(id);
  }
}
