# Dev Bloquinho — Mural de Ideias

API REST do mural colaborativo de ideias para os sistemas internos do time de TI.
Qualquer pessoa pode publicar uma ideia, e outras pessoas podem curtir e comentar.
Não há login: o autor de uma ideia ou de um comentário é apenas um nome digitado.

O projeto foi feito em **NestJS + TypeScript**, com **MongoDB** acessado via **Mongoose**.
Tudo sobe com um único `docker compose up`.

- API: http://localhost:3000
- Swagger: http://localhost:3000/docs
- Coleção: `ideias` (tags e comentários ficam dentro do documento da ideia)

## Stack

| Camada        | Tecnologia                                   |
| ------------- | -------------------------------------------- |
| Runtime       | Node.js 20+                                  |
| Framework     | NestJS 11                                    |
| Linguagem     | TypeScript 5.9                               |
| Banco         | MongoDB 8                                    |
| ODM           | Mongoose 8 (`@nestjs/mongoose`)              |
| Validação     | `class-validator` + `class-transformer`      |
| Documentação  | Swagger (`@nestjs/swagger`) em `/docs`       |
| Testes        | Jest (testes unitários do service)           |
| Infra         | Docker Compose                               |

## Pré-requisitos

Para o caminho mais simples (Docker), você precisa apenas de:

- [Docker](https://docs.docker.com/get-docker/) com Docker Compose v2 (`docker compose version`)

Para rodar a API fora do Docker, você também precisa de:

- Node.js 20 ou superior (`node -v`)
- npm 10 ou superior (`npm -v`)
- Um MongoDB acessível (pode ser o do próprio Compose)

## Como rodar do zero (Docker)

```bash
# 1. Clone o repositório e entre na pasta
git clone https://github.com/Gabriel-Lima-art/Dev-Bloquinho.git
cd Dev-Bloquinho

# 2. Crie o arquivo de variáveis de ambiente
#    Linux/macOS:
cp .env.example .env
#    PowerShell:
#    Copy-Item .env.example .env

# 3. Suba o banco e a API
docker compose up --build
```

O Compose espera o MongoDB ficar saudável antes de iniciar a API, então a primeira
subida pode levar alguns segundos. Quando aparecer no log
`Nest application successfully started`, acesse:

- Swagger: http://localhost:3000/docs
- Listagem: http://localhost:3000/ideias

Para rodar em segundo plano, use `docker compose up --build -d`.
Para acompanhar os logs: `docker compose logs -f api`.

### Parar e limpar

```bash
# Para os containers, mantendo os dados no volume
docker compose down

# Para os containers e apaga também os dados do MongoDB
docker compose down -v
```

> O MongoDB é publicado apenas em `127.0.0.1:27017` para inspeção local com
> `mongosh` ou MongoDB Compass. A API fala com ele pela rede interna do Compose.

## Como rodar localmente (sem Docker para a API)

Útil para desenvolvimento com hot reload. O banco pode continuar no Docker:

```bash
# 1. Instale as dependências (monorepo com npm workspaces)
npm install

# 2. Suba apenas o MongoDB
docker compose up -d mongo

# 3. Crie o .env (veja a seção de variáveis)
cp .env.example .env        # PowerShell: Copy-Item .env.example .env

# 4. Rode a API em modo watch
npm run start:dev
```

Outros scripts da raiz:

| Comando              | O que faz                                       |
| -------------------- | ----------------------------------------------- |
| `npm run build`      | Compila a API para `apps/api/dist`              |
| `npm run start`      | Sobe a API compilada                            |
| `npm run start:dev`  | Sobe a API em modo watch (hot reload)           |
| `npm run start:prod` | Executa o build de produção (`node dist/main.js`) |
| `npm test`           | Roda os testes unitários                        |
| `npm run test:watch` | Testes em modo watch                            |
| `npm run test:cov`   | Testes com relatório de cobertura               |

## Variáveis de ambiente

O repositório **não contém credenciais nem URLs de banco**. O arquivo `.env` é
ignorado pelo Git; apenas o `.env.example` é versionado.

| Variável      | Obrigatória | Padrão | Descrição                                              |
| ------------- | ----------- | ------ | ------------------------------------------------------ |
| `PORT`        | não         | `3000` | Porta HTTP da API e porta publicada no host pelo Compose |
| `MONGODB_URI` | sim         | —      | String de conexão do MongoDB                            |

Exemplo (`.env.example`):

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/dev_bloquinho
```

Dentro do Docker Compose o serviço `api` sobrescreve `MONGODB_URI` para
`mongodb://mongo:27017/dev_bloquinho`, que é o endereço interno do container
do banco. Por isso o `.env` local continua apontando para `localhost`.

## Endpoints

Todas as rotas abaixo estão documentadas e podem ser testadas em `/docs`.

| Método   | Rota                          | Sucesso | Descrição                                  |
| -------- | ----------------------------- | ------- | ------------------------------------------ |
| `POST`   | `/ideias`                     | `201`   | Cria uma ideia com 0 curtidas e sem comentários |
| `GET`    | `/ideias`                     | `200`   | Lista todas as ideias, da mais nova para a mais antiga |
| `GET`    | `/ideias?tag=front`           | `200`   | Lista só as ideias que têm a tag            |
| `PATCH`  | `/ideias/:id/curtir`          | `200`   | Soma 1 nas curtidas e devolve a ideia atualizada |
| `POST`   | `/ideias/:id/comentarios`     | `201`   | Adiciona um comentário e devolve a ideia atualizada |
| `DELETE` | `/ideias/:id`                 | `204`   | Exclui a ideia e seus comentários (sem corpo) |

### POST /ideias

Cria uma ideia. `curtidas`, `comentarios`, `criadoEm`, `atualizadoEm` e `_id` são
gerados pela API e **não podem** ser enviados (se forem, a resposta é `400`).

```bash
curl -X POST http://localhost:3000/ideias \
  -H "Content-Type: application/json" \
  -d '{
    "titulo": "Modo escuro no Patrimônio",
    "descricao": "Opção de tema escuro para quem usa o sistema o dia todo",
    "autor": "Gabriel",
    "tags": [" Front ", "front", "UX"]
  }'
```

Resposta `201` (as tags são normalizadas para minúsculas e sem repetição):

```json
{
  "_id": "676010a1f1c2b3a4d5e6f7a8",
  "titulo": "Modo escuro no Patrimônio",
  "descricao": "Opção de tema escuro para quem usa o sistema o dia todo",
  "autor": "Gabriel",
  "tags": ["front", "ux"],
  "curtidas": 0,
  "comentarios": [],
  "criadoEm": "2026-12-16T09:00:00.000Z",
  "atualizadoEm": "2026-12-16T09:00:00.000Z"
}
```

Campos:

| Campo         | Tipo            | Regra                                                      |
| ------------- | --------------- | ---------------------------------------------------------- |
| `titulo`      | string          | obrigatório, até 80 caracteres                             |
| `descricao`   | string          | opcional, até 500 caracteres                               |
| `autor`       | string          | obrigatório                                                |
| `tags`        | array de string | opcional; salvo em minúsculas, sem repetição e sem itens vazios |
| `curtidas`    | número          | começa em `0`; não pode ser enviado na criação              |
| `comentarios` | array           | começa vazio; cada comentário tem `autor`, `texto` e `criadoEm` |
| `criadoEm` / `atualizadoEm` | data | gerados pela API                             |

### GET /ideias

Lista todas as ideias, da mais nova para a mais antiga.

```bash
curl http://localhost:3000/ideias
```

Resposta `200`: array de ideias no mesmo formato da criação.

### GET /ideias?tag=front

Lista apenas as ideias que possuem a tag informada. A comparação ignora
maiúsculas/minúsculas (`?tag=FRONT` encontra `front`) e usa o índice de `tags`.

```bash
curl "http://localhost:3000/ideias?tag=front"
```

Resposta `200`: array de ideias. Tag vazia, repetida (`?tag=a&tag=b`) ou de tipo
inesperado retorna `400`.

### PATCH /ideias/:id/curtir

Soma 1 nas curtidas da ideia e devolve a ideia atualizada. A alteração é feita com
o operador atômico `$inc`, sem regravar o documento inteiro.

```bash
curl -X PATCH http://localhost:3000/ideias/676010a1f1c2b3a4d5e6f7a8/curtir
```

Resposta `200`: a ideia com `curtidas` incrementado e `atualizadoEm` renovado.

### POST /ideias/:id/comentarios

Adiciona um comentário à ideia e devolve a ideia atualizada. O `criadoEm` do
comentário é gerado pela API e não pode ser enviado no corpo (se for, `400`).
O comentário é inserido com `$push`, sem regravar o documento inteiro.

```bash
curl -X POST http://localhost:3000/ideias/676010a1f1c2b3a4d5e6f7a8/comentarios \
  -H "Content-Type: application/json" \
  -d '{ "autor": "Samuel", "texto": "Boa, dá pra usar o tema do Tailwind" }'
```

Resposta `201`:

```json
{
  "_id": "676010a1f1c2b3a4d5e6f7a8",
  "titulo": "Modo escuro no Patrimônio",
  "autor": "Gabriel",
  "tags": ["front", "ux"],
  "curtidas": 0,
  "comentarios": [
    {
      "autor": "Samuel",
      "texto": "Boa, dá pra usar o tema do Tailwind",
      "criadoEm": "2026-12-16T10:00:00.000Z",
      "_id": "676011b2f1c2b3a4d5e6f7a9"
    }
  ],
  "criadoEm": "2026-12-16T09:00:00.000Z",
  "atualizadoEm": "2026-12-16T10:00:00.000Z"
}
```

### DELETE /ideias/:id

Exclui a ideia e, junto com ela, os comentários (que ficam embutidos no documento).

```bash
curl -i -X DELETE http://localhost:3000/ideias/676010a1f1c2b3a4d5e6f7a8
```

Resposta `204 No Content`, sem corpo.

## Erros

| Situação                                              | Status | Corpo                                  |
| ----------------------------------------------------- | ------ | -------------------------------------- |
| Corpo inválido (campo faltando, tipo errado, limite excedido, campo extra) | `400` | `{ "message": [...], "error": "Bad Request", "statusCode": 400 }` |
| JSON malformado                                       | `400`  | `{ "message": "...", "error": "Bad Request", "statusCode": 400 }` |
| `:id` fora do formato ObjectId (24 hexadecimais)      | `404`  | `{ "message": "Ideia com id \"...\" não encontrada", "error": "Not Found", "statusCode": 404 }` |
| `:id` válido, mas ideia inexistente                   | `404`  | idem acima                             |

A mensagem do `400` indica o que está errado, por exemplo:

```json
{
  "message": [
    "titulo deve ter no máximo 80 caracteres",
    "autor é obrigatório"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

Nenhum endpoint devolve `500` por causa de entrada do usuário: ids malformados
são tratados como `404` antes de chegar ao Mongoose, e a validação rejeita o
resto com `400`.

## Testes

Os testes são unitários do service, com o `Model` do Mongoose mockado — não
precisam de banco rodando:

```bash
npm test
```

Cobrem criação (valores iniciais, normalização de tags), listagem (ordem e filtro),
curtir (`$inc` e `404`), comentar (`$push`, `criadoEm` e `404`) e remoção (`404`).

```bash
npm run test:cov   # com cobertura
```

## Modelo de dados

Uma única coleção, `ideias`. Tags são um array de strings e comentários são
subdocumentos embutidos — não existem coleções separadas para eles.

```json
{
  "_id": "676010a1f1c2b3a4d5e6f7a8",
  "titulo": "Modo escuro no Patrimônio",
  "descricao": "Opção de tema escuro para quem usa o sistema o dia todo",
  "autor": "Gabriel",
  "tags": ["front", "ux"],
  "curtidas": 3,
  "comentarios": [
    {
      "autor": "Samuel",
      "texto": "Boa, dá pra usar o tema do Tailwind",
      "criadoEm": "2026-12-16T10:00:00.000Z"
    }
  ],
  "criadoEm": "2026-12-16T09:00:00.000Z",
  "atualizadoEm": "2026-12-16T10:00:00.000Z"
}
```

O filtro por tag tem um índice multikey em `tags` (criado pelo schema). Para
conferir no banco:

```bash
docker compose exec mongo mongosh --quiet --eval \
  "db.getSiblingDB('dev_bloquinho').ideias.getIndexes()"
```

## Estrutura do projeto

```
dev-bloquinho/
├── apps/
│   └── api/
│       ├── src/
│       │   ├── ideias/
│       │   │   ├── dto/            # entrada, resposta e transformações
│       │   │   ├── schemas/        # ideia e comentário embutido
│       │   │   ├── ideias.controller.ts
│       │   │   ├── ideias.service.ts
│       │   │   ├── ideias.service.spec.ts
│       │   │   └── ideias.module.ts
│       │   ├── app.module.ts
│       │   └── main.ts             # ValidationPipe global e Swagger
│       └── tsconfig*.json
├── docs/architecture/decisoes-tecnicas.md
├── infra/docker/api.Dockerfile
├── docker-compose.yml
├── .env.example
└── package.json                    # npm workspaces
```

## Decisões técnicas

As escolhas de modelagem, validação, erros, testes e Docker estão explicadas em
[docs/architecture/decisoes-tecnicas.md](docs/architecture/decisoes-tecnicas.md).

## Perguntas

<!--
  Esta seção deve ser respondida pelo autor do projeto, com as próprias palavras.
  As respostas abaixo estão em branco de propósito.
-->

### 1. Se este mural fosse feito em MySQL, quantas tabelas existiriam e quais joins a listagem precisaria?

_A preencher._

### 2. O que ficou mais simples por usar MongoDB?

_A preencher._

### 3. Como você listaria todos os comentários de um mesmo autor, em todas as ideias? Isso seria mais fácil no MySQL?

_A preencher._

### 4. Por que os comentários ficaram dentro da ideia e não numa coleção separada? Em que situação você separaria?

_A preencher._

### 5. O Sistema de Patrimônio deveria usar MongoDB? Justifique.

_A preencher._
