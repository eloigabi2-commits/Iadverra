// Leituras do quadro no formato que a tela usa (src/components/quadro/tipos.ts)
import type { Prisma } from "@/generated/prisma/client";
import type { CartaoDados, DetalhesCartao } from "@/components/quadro/tipos";
import { prisma } from "./prisma";

export type CartaoComLista = CartaoDados & { listaId: string };

// Resumo dos cartões para a frente do quadro: contadores no lugar do conteúdo,
// para um quadro com milhares de cartões abrir rápido
export async function resumosDosCartoes(where: Prisma.CartaoWhereInput): Promise<CartaoComLista[]> {
  const cartoes = await prisma.cartao.findMany({
    where,
    orderBy: { pos: "asc" },
    select: {
      id: true,
      listaId: true,
      titulo: true,
      descricao: true,
      pos: true,
      concluido: true,
      arquivado: true,
      inicio: true,
      entrega: true,
      capaAnexoId: true,
      capaCor: true,
      capaCheia: true,
      criadoEm: true,
      _count: { select: { anexos: true, atividades: { where: { tipo: "comentario" } } } },
    },
  });
  if (!cartoes.length) return [];
  const ids = cartoes.map((c) => c.id);
  const capas = cartoes.map((c) => c.capaAnexoId).filter((id): id is string => !!id);

  // ligações com etiquetas e membros por SQL direto: o carregamento de relações do
  // Prisma voltava vazio para quadros com milhares de cartões
  const [ligEtiquetas, ligMembros, itens, capasComImagem] = await Promise.all([
    prisma.$queryRaw<{ A: string; B: string }[]>`SELECT "A", "B" FROM "_CartaoToEtiqueta" WHERE "A" = ANY(${ids}::text[])`,
    prisma.$queryRaw<{ A: string; B: string }[]>`SELECT "A", "B" FROM "_CartaoToQuadroMembro" WHERE "A" = ANY(${ids}::text[])`,
    prisma.$queryRaw<{ cartao_id: string; total: number; feitos: number }[]>`
      SELECT k.cartao_id, count(i.id)::int AS total, (count(i.id) FILTER (WHERE i.feito))::int AS feitos
      FROM checklist k JOIN checklist_item i ON i.checklist_id = k.id
      WHERE k.cartao_id = ANY(${ids}::text[])
      GROUP BY k.cartao_id`,
    capas.length
      ? prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM cartao_anexo WHERE id = ANY(${capas}::text[]) AND (dados IS NOT NULL OR chave IS NOT NULL) AND mime LIKE 'image/%'`
      : Promise.resolve([]),
  ]);
  const itensPorCartao = new Map(itens.map((i) => [i.cartao_id, i]));
  const agrupar = (linhas: { A: string; B: string }[]) => {
    const mapa = new Map<string, string[]>();
    for (const { A, B } of linhas) {
      const lista = mapa.get(A);
      if (lista) lista.push(B);
      else mapa.set(A, [B]);
    }
    return mapa;
  };
  const etiquetasPorCartao = agrupar(ligEtiquetas);
  const membrosPorCartao = agrupar(ligMembros);
  const imagens = new Set(capasComImagem.map((c) => c.id));

  return cartoes.map((c) => ({
    id: c.id,
    listaId: c.listaId,
    titulo: c.titulo,
    pos: c.pos,
    concluido: c.concluido,
    arquivado: c.arquivado,
    inicio: c.inicio?.toISOString() ?? null,
    entrega: c.entrega?.toISOString() ?? null,
    capaAnexoId: c.capaAnexoId,
    capaImagem: !!c.capaAnexoId && imagens.has(c.capaAnexoId),
    capaCor: c.capaCor,
    capaCheia: c.capaCheia,
    etiquetaIds: etiquetasPorCartao.get(c.id) ?? [],
    membroIds: membrosPorCartao.get(c.id) ?? [],
    temDescricao: c.descricao.trim().length > 0,
    anexos: c._count.anexos,
    itens: itensPorCartao.get(c.id)?.total ?? 0,
    itensFeitos: itensPorCartao.get(c.id)?.feitos ?? 0,
    comentarios: c._count.atividades,
    criadoEm: c.criadoEm.toISOString(),
  }));
}

export async function detalhesDoCartao(cartaoId: string): Promise<DetalhesCartao | null> {
  const c = await prisma.cartao.findUnique({
    where: { id: cartaoId },
    select: {
      descricao: true,
      anexos: {
        orderBy: { criadoEm: "asc" },
        select: { id: true, nome: true, mime: true, tamanho: true, url: true, chave: true, criadoEm: true },
      },
      checklists: { orderBy: { pos: "asc" }, include: { itens: { orderBy: { pos: "asc" } } } },
    },
  });
  if (!c) return null;
  return {
    descricao: c.descricao,
    anexos: c.anexos.map((a) => ({ id: a.id, nome: a.nome, mime: a.mime, tamanho: a.tamanho, link: a.chave ? null : a.url, criadoEm: a.criadoEm.toISOString() })),
    checklists: c.checklists.map((k) => ({
      id: k.id,
      nome: k.nome,
      pos: k.pos,
      itens: k.itens.map((i) => ({ id: i.id, nome: i.nome, feito: i.feito, pos: i.pos })),
    })),
  };
}
