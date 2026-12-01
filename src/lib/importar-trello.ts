// Grava no banco, em lotes, o que src/lib/trello-formato.ts converteu do Trello.
// Tudo é chaveado pelo id do Trello: repetir um lote (porque a conexão caiu, ou
// para reimportar) atualiza o que já existe em vez de duplicar.
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { anexosTransferidos, apagarArquivo, chaveDoTrello, guardarArquivo, r2Configurado } from "./arquivos";
import { prisma } from "./prisma";
import { ANEXO_MAX_BYTES } from "./quadro";
import { converterAcao, type ImportAtividade, type ImportCartao, type ImportEstrutura, type TrelloAcao } from "./trello-formato";

export async function importarEstrutura(e: ImportEstrutura): Promise<string> {
  const quadro = await prisma.quadro.upsert({
    where: { trelloId: e.trelloId },
    create: { trelloId: e.trelloId, nome: e.nome, descricao: e.descricao, cor: e.cor },
    update: { nome: e.nome, descricao: e.descricao, cor: e.cor },
  });

  for (const et of e.etiquetas) {
    await prisma.etiqueta.upsert({
      where: { trelloId: et.trelloId },
      create: { trelloId: et.trelloId, quadroId: quadro.id, nome: et.nome, cor: et.cor },
      update: { nome: et.nome, cor: et.cor },
    });
  }
  for (const m of e.membros) {
    // o mesmo nome já pode existir no quadro (criado à mão no painel): junta os dois
    await prisma.quadroMembro.upsert({
      where: { quadroId_nome: { quadroId: quadro.id, nome: m.nome } },
      create: { trelloId: m.trelloId, quadroId: quadro.id, nome: m.nome },
      update: { trelloId: m.trelloId },
    });
  }
  for (const l of e.listas) {
    const dados = { nome: l.nome, pos: l.pos, arquivada: l.arquivada, cor: l.cor };
    await prisma.quadroLista.upsert({
      where: { trelloId: l.trelloId },
      create: { trelloId: l.trelloId, quadroId: quadro.id, ...dados },
      update: dados,
    });
  }
  return quadro.id;
}

async function mapaPorTrelloId(tabela: "etiqueta" | "quadroMembro" | "quadroLista", quadroId: string) {
  const linhas =
    tabela === "etiqueta"
      ? await prisma.etiqueta.findMany({ where: { quadroId, trelloId: { not: null } }, select: { id: true, trelloId: true } })
      : tabela === "quadroMembro"
        ? await prisma.quadroMembro.findMany({ where: { quadroId, trelloId: { not: null } }, select: { id: true, trelloId: true } })
        : await prisma.quadroLista.findMany({ where: { quadroId, trelloId: { not: null } }, select: { id: true, trelloId: true } });
  return new Map(linhas.map((l) => [l.trelloId!, l.id]));
}

export async function importarCartoes(quadroId: string, cartoes: ImportCartao[]): Promise<number> {
  if (!cartoes.length) return 0;
  const [etiquetas, membros, listas] = await Promise.all([
    mapaPorTrelloId("etiqueta", quadroId),
    mapaPorTrelloId("quadroMembro", quadroId),
    mapaPorTrelloId("quadroLista", quadroId),
  ]);
  const validos = cartoes.filter((c) => listas.has(c.listaTrelloId));
  const existentes = new Map(
    (
      await prisma.cartao.findMany({
        where: { trelloId: { in: validos.map((c) => c.trelloId) } },
        select: { id: true, trelloId: true },
      })
    ).map((c) => [c.trelloId!, c.id]),
  );

  const idDe = new Map<string, string>();
  const novos: Prisma.CartaoCreateManyInput[] = [];
  const atualizar: { id: string; dados: Prisma.CartaoUncheckedUpdateInput }[] = [];
  for (const c of validos) {
    const dados = {
      listaId: listas.get(c.listaTrelloId)!,
      titulo: c.titulo,
      descricao: c.descricao,
      pos: c.pos,
      arquivado: c.arquivado,
      concluido: c.concluido,
      inicio: c.inicio ? new Date(c.inicio) : null,
      entrega: c.entrega ? new Date(c.entrega) : null,
      capaCor: c.capaCor,
      capaCheia: c.capaCheia,
    };
    const ja = existentes.get(c.trelloId);
    if (ja) {
      idDe.set(c.trelloId, ja);
      atualizar.push({ id: ja, dados });
    } else {
      const id = randomUUID();
      idDe.set(c.trelloId, id);
      novos.push({ id, trelloId: c.trelloId, criadoEm: new Date(c.criadoEm), ...dados });
    }
  }

  if (novos.length) await prisma.cartao.createMany({ data: novos, skipDuplicates: true });
  if (atualizar.length) await prisma.$transaction(atualizar.map((a) => prisma.cartao.update({ where: { id: a.id }, data: a.dados })));

  const ids = [...idDe.values()];

  // etiquetas e membros: refaz as ligações do lote de uma vez
  const etA: string[] = [];
  const etB: string[] = [];
  const mbA: string[] = [];
  const mbB: string[] = [];
  for (const c of validos) {
    const id = idDe.get(c.trelloId)!;
    for (const t of new Set(c.etiquetas)) {
      if (!etiquetas.has(t)) continue;
      etA.push(id);
      etB.push(etiquetas.get(t)!);
    }
    for (const t of new Set(c.membros)) {
      if (!membros.has(t)) continue;
      mbA.push(id);
      mbB.push(membros.get(t)!);
    }
  }
  // numa transação: quem estiver com o quadro aberto nunca vê o cartão sem etiquetas no meio da troca
  await prisma.$transaction([
    prisma.$executeRaw`DELETE FROM "_CartaoToEtiqueta" WHERE "A" = ANY(${ids}::text[])`,
    prisma.$executeRaw`DELETE FROM "_CartaoToQuadroMembro" WHERE "A" = ANY(${ids}::text[])`,
    prisma.$executeRaw`INSERT INTO "_CartaoToEtiqueta" ("A", "B") SELECT * FROM unnest(${etA}::text[], ${etB}::text[]) ON CONFLICT DO NOTHING`,
    prisma.$executeRaw`INSERT INTO "_CartaoToQuadroMembro" ("A", "B") SELECT * FROM unnest(${mbA}::text[], ${mbB}::text[]) ON CONFLICT DO NOTHING`,
  ]);

  // anexos: os que já existem ficam como estão (podem já ter sido baixados para o banco)
  const anexos = validos.flatMap((c) =>
    c.anexos.map((a) => ({
      id: randomUUID(),
      trelloId: a.trelloId,
      cartaoId: idDe.get(c.trelloId)!,
      nome: a.nome,
      mime: a.mime,
      tamanho: a.tamanho,
      url: a.url,
      criadoEm: new Date(a.criadoEm),
    })),
  );
  if (anexos.length) await prisma.cartaoAnexo.createMany({ data: anexos, skipDuplicates: true });
  await ligarTransferidos(anexos.map((a) => a.trelloId));

  // capa de imagem: aponta para o anexo pelo id do Trello
  const comCapa = validos.filter((c) => c.capaAnexoTrelloId && !c.capaCor);
  if (comCapa.length) {
    const anexosCapa = new Map(
      (
        await prisma.cartaoAnexo.findMany({
          where: { trelloId: { in: comCapa.map((c) => c.capaAnexoTrelloId!) } },
          select: { id: true, trelloId: true },
        })
      ).map((a) => [a.trelloId!, a.id]),
    );
    const cs: string[] = [];
    const as: string[] = [];
    for (const c of comCapa) {
      const anexo = anexosCapa.get(c.capaAnexoTrelloId!);
      if (!anexo) continue;
      cs.push(idDe.get(c.trelloId)!);
      as.push(anexo);
    }
    if (cs.length) {
      await prisma.$executeRaw`UPDATE cartao SET capa_anexo_id = v.anexo FROM (SELECT unnest(${cs}::text[]) AS c, unnest(${as}::text[]) AS anexo) v WHERE cartao.id = v.c`;
    }
  }

  // checklists vindas do Trello são refeitas; as criadas no painel ficam
  await prisma.checklist.deleteMany({ where: { cartaoId: { in: ids }, trelloId: { not: null } } });
  const checklists: { id: string; trelloId: string; cartaoId: string; nome: string; pos: number }[] = [];
  const itens: { trelloId: string; checklistId: string; nome: string; pos: number; feito: boolean }[] = [];
  for (const c of validos) {
    for (const k of c.checklists) {
      const id = randomUUID();
      checklists.push({ id, trelloId: k.trelloId, cartaoId: idDe.get(c.trelloId)!, nome: k.nome, pos: k.pos });
      for (const i of k.itens) itens.push({ trelloId: i.trelloId, checklistId: id, nome: i.nome, pos: i.pos, feito: i.feito });
    }
  }
  if (checklists.length) await prisma.checklist.createMany({ data: checklists, skipDuplicates: true });
  if (itens.length) await prisma.checklistItem.createMany({ data: itens, skipDuplicates: true });

  return validos.length;
}

// Anexos que scripts/transferir-anexos.ts já mandou para o R2 passam a abrir de lá
export async function ligarTransferidos(trelloIds: string[]): Promise<number> {
  if (!trelloIds.length) return 0;
  const lista = await anexosTransferidos();
  const prontos = trelloIds.filter((id) => lista[id]);
  if (!prontos.length) return 0;
  const pendentes = await prisma.cartaoAnexo.findMany({
    where: { trelloId: { in: prontos }, chave: null, dados: null },
    select: { id: true, trelloId: true },
  });
  await prisma.$transaction(
    pendentes.map((a) =>
      prisma.cartaoAnexo.update({
        where: { id: a.id },
        data: { chave: chaveDoTrello(a.trelloId!), mime: lista[a.trelloId!].mime, tamanho: lista[a.trelloId!].tamanho },
      }),
    ),
  );
  return pendentes.length;
}

export async function importarAtividades(quadroId: string, atividades: ImportAtividade[]): Promise<number> {
  if (!atividades.length) return 0;
  const cartoes = new Map(
    (
      await prisma.cartao.findMany({
        where: { trelloId: { in: [...new Set(atividades.map((a) => a.cartaoTrelloId))] } },
        select: { id: true, trelloId: true },
      })
    ).map((c) => [c.trelloId!, c.id]),
  );
  const linhas = atividades
    .filter((a) => cartoes.has(a.cartaoTrelloId))
    .map((a) => ({
      trelloId: a.trelloId,
      quadroId,
      cartaoId: cartoes.get(a.cartaoTrelloId)!,
      tipo: a.tipo,
      texto: a.texto,
      autor: a.autor,
      criadoEm: new Date(a.criadoEm),
    }));
  if (!linhas.length) return 0;
  const r = await prisma.cartaoAtividade.createMany({ data: linhas, skipDuplicates: true });
  return r.count;
}

// --- Com a chave da API do Trello (opcional) ---

export type ChaveTrello = { chave: string; token: string };

function cabecalho(c: ChaveTrello) {
  return { Authorization: `OAuth oauth_consumer_key="${c.chave}", oauth_token="${c.token}"` };
}

// O "Exportar como JSON" traz só as últimas 1000 ações; pela API vêm todos os comentários e o histórico.
// Uma página por chamada: devolve o "antes" da próxima, ou null no fim.
export async function importarHistoricoDaApi(
  quadroId: string,
  c: ChaveTrello,
  antes: string | null,
): Promise<{ importados: number; proximo: string | null }> {
  const quadro = await prisma.quadro.findUnique({ where: { id: quadroId }, select: { trelloId: true } });
  if (!quadro?.trelloId) throw new Error("quadro sem id do Trello");
  const tipos = "commentCard,createCard,copyCard,updateCard:idList,updateCard:closed,addAttachmentToCard,addChecklistToCard,updateCheckItemStateOnCard,addMemberToCard";
  const url = new URL(`https://api.trello.com/1/boards/${quadro.trelloId}/actions`);
  url.searchParams.set("filter", tipos);
  url.searchParams.set("limit", "1000");
  url.searchParams.set("memberCreator_fields", "fullName");
  if (antes) url.searchParams.set("before", antes);
  const resposta = await fetch(url, { headers: cabecalho(c) });
  if (resposta.status === 401) throw new Error("chave ou token do Trello inválidos");
  if (!resposta.ok) throw new Error(`Trello respondeu ${resposta.status}`);
  const acoes = (await resposta.json()) as TrelloAcao[];
  const convertidas = acoes.map(converterAcao).filter((a): a is ImportAtividade => a !== null);
  const importados = await importarAtividades(quadroId, convertidas);
  return { importados, proximo: acoes.length === 1000 ? acoes[acoes.length - 1].id : null };
}

// Baixa alguns anexos que ainda são só link do Trello e guarda no R2 (ou no banco,
// sem R2). Chamar em sequência até "restantes" chegar a zero. Os que falham ficam
// com tamanho -1, para não serem tentados de novo, e continuam como link.
export async function baixarAnexos(quadroId: string, c: ChaveTrello, limite = 6): Promise<{ baixados: number; falhas: number; restantes: number }> {
  const comR2 = r2Configurado();
  const onde = {
    dados: null,
    chave: null,
    trelloId: { not: null },
    url: { startsWith: "https://trello.com/" },
    tamanho: { gte: 0, ...(comR2 ? {} : { lte: ANEXO_MAX_BYTES }) },
    cartao: { lista: { quadroId } },
  };
  const pendentes = await prisma.cartaoAnexo.findMany({
    where: onde,
    take: limite,
    select: { id: true, nome: true, trelloId: true, cartao: { select: { trelloId: true } } },
  });
  let baixados = 0;
  let falhas = 0;
  for (const a of pendentes) {
    const endereco = `https://api.trello.com/1/cards/${a.cartao.trelloId}/attachments/${a.trelloId}/download/${encodeURIComponent(a.nome)}`;
    const resposta = await fetch(endereco, { headers: cabecalho(c) }).catch(() => null);
    if (resposta?.status === 401) throw new Error("chave ou token do Trello inválidos");
    const corpo = resposta?.ok ? new Uint8Array(await resposta.arrayBuffer()) : null;
    const mime = resposta?.headers.get("content-type")?.split(";")[0] || "application/octet-stream";
    if (corpo && (comR2 || corpo.length <= ANEXO_MAX_BYTES)) {
      const chave = comR2 ? chaveDoTrello(a.trelloId!) : null;
      if (chave) await guardarArquivo(chave, corpo, mime, a.nome);
      await prisma.cartaoAnexo.update({
        where: { id: a.id },
        data: { chave, dados: chave ? null : corpo, tamanho: corpo.length, mime },
      });
      baixados++;
    } else {
      await prisma.cartaoAnexo.update({ where: { id: a.id }, data: { tamanho: -1 } });
      falhas++;
    }
  }
  const restantes = await prisma.cartaoAnexo.count({ where: onde });
  return { baixados, falhas, restantes };
}

// Apaga do R2 o arquivo do anexo, se nenhum outro anexo (cópia de cartão) usa o mesmo
export async function apagarArquivoSeSozinho(chave: string | null) {
  if (!chave || !r2Configurado()) return;
  const outros = await prisma.cartaoAnexo.count({ where: { chave } });
  if (outros === 0) await apagarArquivo(chave).catch(() => undefined);
}
