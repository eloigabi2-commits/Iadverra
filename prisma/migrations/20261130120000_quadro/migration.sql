-- CreateTable
CREATE TABLE "quadro" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT NOT NULL DEFAULT '',
    "cor" TEXT NOT NULL DEFAULT 'oceano',
    "trello_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quadro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quadro_lista" (
    "id" TEXT NOT NULL,
    "quadro_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "pos" DOUBLE PRECISION NOT NULL,
    "cor" TEXT,
    "arquivada" BOOLEAN NOT NULL DEFAULT false,
    "trello_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quadro_lista_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "etiqueta" (
    "id" TEXT NOT NULL,
    "quadro_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "trello_id" TEXT,

    CONSTRAINT "etiqueta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quadro_membro" (
    "id" TEXT NOT NULL,
    "quadro_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "trello_id" TEXT,

    CONSTRAINT "quadro_membro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cartao" (
    "id" TEXT NOT NULL,
    "lista_id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL DEFAULT '',
    "pos" DOUBLE PRECISION NOT NULL,
    "concluido" BOOLEAN NOT NULL DEFAULT false,
    "arquivado" BOOLEAN NOT NULL DEFAULT false,
    "inicio" TIMESTAMP(3),
    "entrega" TIMESTAMP(3),
    "capa_anexo_id" TEXT,
    "capa_cor" TEXT,
    "capa_cheia" BOOLEAN NOT NULL DEFAULT false,
    "trello_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cartao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cartao_anexo" (
    "id" TEXT NOT NULL,
    "cartao_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "dados" BYTEA,
    "chave" TEXT,
    "url" TEXT,
    "trello_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cartao_anexo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist" (
    "id" TEXT NOT NULL,
    "cartao_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "pos" DOUBLE PRECISION NOT NULL,
    "trello_id" TEXT,

    CONSTRAINT "checklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_item" (
    "id" TEXT NOT NULL,
    "checklist_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "pos" DOUBLE PRECISION NOT NULL,
    "feito" BOOLEAN NOT NULL DEFAULT false,
    "trello_id" TEXT,

    CONSTRAINT "checklist_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cartao_atividade" (
    "id" TEXT NOT NULL,
    "quadro_id" TEXT NOT NULL,
    "cartao_id" TEXT,
    "tipo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "autor" TEXT NOT NULL,
    "trello_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "editado_em" TIMESTAMP(3),

    CONSTRAINT "cartao_atividade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CartaoToEtiqueta" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_CartaoToEtiqueta_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_CartaoToQuadroMembro" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_CartaoToQuadroMembro_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "quadro_trello_id_key" ON "quadro"("trello_id");

-- CreateIndex
CREATE UNIQUE INDEX "quadro_lista_trello_id_key" ON "quadro_lista"("trello_id");

-- CreateIndex
CREATE INDEX "quadro_lista_quadro_id_pos_idx" ON "quadro_lista"("quadro_id", "pos");

-- CreateIndex
CREATE UNIQUE INDEX "etiqueta_trello_id_key" ON "etiqueta"("trello_id");

-- CreateIndex
CREATE INDEX "etiqueta_quadro_id_idx" ON "etiqueta"("quadro_id");

-- CreateIndex
CREATE UNIQUE INDEX "quadro_membro_trello_id_key" ON "quadro_membro"("trello_id");

-- CreateIndex
CREATE UNIQUE INDEX "quadro_membro_quadro_id_nome_key" ON "quadro_membro"("quadro_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "cartao_trello_id_key" ON "cartao"("trello_id");

-- CreateIndex
CREATE INDEX "cartao_lista_id_pos_idx" ON "cartao"("lista_id", "pos");

-- CreateIndex
CREATE UNIQUE INDEX "cartao_anexo_trello_id_key" ON "cartao_anexo"("trello_id");

-- CreateIndex
CREATE INDEX "cartao_anexo_cartao_id_idx" ON "cartao_anexo"("cartao_id");

-- CreateIndex
CREATE UNIQUE INDEX "checklist_trello_id_key" ON "checklist"("trello_id");

-- CreateIndex
CREATE INDEX "checklist_cartao_id_idx" ON "checklist"("cartao_id");

-- CreateIndex
CREATE UNIQUE INDEX "checklist_item_trello_id_key" ON "checklist_item"("trello_id");

-- CreateIndex
CREATE INDEX "checklist_item_checklist_id_idx" ON "checklist_item"("checklist_id");

-- CreateIndex
CREATE UNIQUE INDEX "cartao_atividade_trello_id_key" ON "cartao_atividade"("trello_id");

-- CreateIndex
CREATE INDEX "cartao_atividade_cartao_id_criado_em_idx" ON "cartao_atividade"("cartao_id", "criado_em");

-- CreateIndex
CREATE INDEX "cartao_atividade_quadro_id_criado_em_idx" ON "cartao_atividade"("quadro_id", "criado_em");

-- CreateIndex
CREATE INDEX "_CartaoToEtiqueta_B_index" ON "_CartaoToEtiqueta"("B");

-- CreateIndex
CREATE INDEX "_CartaoToQuadroMembro_B_index" ON "_CartaoToQuadroMembro"("B");

-- AddForeignKey
ALTER TABLE "quadro_lista" ADD CONSTRAINT "quadro_lista_quadro_id_fkey" FOREIGN KEY ("quadro_id") REFERENCES "quadro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "etiqueta" ADD CONSTRAINT "etiqueta_quadro_id_fkey" FOREIGN KEY ("quadro_id") REFERENCES "quadro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quadro_membro" ADD CONSTRAINT "quadro_membro_quadro_id_fkey" FOREIGN KEY ("quadro_id") REFERENCES "quadro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cartao" ADD CONSTRAINT "cartao_lista_id_fkey" FOREIGN KEY ("lista_id") REFERENCES "quadro_lista"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cartao_anexo" ADD CONSTRAINT "cartao_anexo_cartao_id_fkey" FOREIGN KEY ("cartao_id") REFERENCES "cartao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist" ADD CONSTRAINT "checklist_cartao_id_fkey" FOREIGN KEY ("cartao_id") REFERENCES "cartao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_item" ADD CONSTRAINT "checklist_item_checklist_id_fkey" FOREIGN KEY ("checklist_id") REFERENCES "checklist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cartao_atividade" ADD CONSTRAINT "cartao_atividade_quadro_id_fkey" FOREIGN KEY ("quadro_id") REFERENCES "quadro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cartao_atividade" ADD CONSTRAINT "cartao_atividade_cartao_id_fkey" FOREIGN KEY ("cartao_id") REFERENCES "cartao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CartaoToEtiqueta" ADD CONSTRAINT "_CartaoToEtiqueta_A_fkey" FOREIGN KEY ("A") REFERENCES "cartao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CartaoToEtiqueta" ADD CONSTRAINT "_CartaoToEtiqueta_B_fkey" FOREIGN KEY ("B") REFERENCES "etiqueta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CartaoToQuadroMembro" ADD CONSTRAINT "_CartaoToQuadroMembro_A_fkey" FOREIGN KEY ("A") REFERENCES "cartao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CartaoToQuadroMembro" ADD CONSTRAINT "_CartaoToQuadroMembro_B_fkey" FOREIGN KEY ("B") REFERENCES "quadro_membro"("id") ON DELETE CASCADE ON UPDATE CASCADE;
