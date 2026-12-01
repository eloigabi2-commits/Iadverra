"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sessaoAtual, veTudo, type Sessao } from "@/lib/painel-auth";
import { COR_ETIQUETA_PADRAO, CORES_CAPA, CORES_ETIQUETA, fundoValido, posEntre } from "@/lib/quadro";
import { detalhesDoCartao, resumosDosCartoes, type CartaoComLista } from "@/lib/quadro-dados";
import { apagarArquivoSeSozinho } from "@/lib/importar-trello";
import { apagarArquivos, r2Configurado } from "@/lib/arquivos";
import type { DetalhesCartao } from "@/components/quadro/tipos";

// O quadro tem dados de todos os clientes: só gestor e supervisão entram
async function exigirAcessoAoQuadro(): Promise<Sessao> {
  const sessao = await sessaoAtual();
  if (!sessao) redirect("/painel/login");
  if (!veTudo(sessao)) notFound();
  return sessao;
}

// Nome que aparece nos comentários e no histórico
function autorDa(sessao: Sessao): string {
  return sessao.gestor ? "Gestor" : sessao.atendente.nome;
}

// Toda mudança redesenha o quadro aberto na mesma ida ao servidor
function atualizarTela() {
  revalidatePath("/painel/quadros/[id]", "page");
}

function texto(valor: unknown, max = 500): string {
  return String(valor ?? "").trim().slice(0, max);
}

function dataOuNull(valor: unknown): Date | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const d = new Date(String(valor));
  return Number.isNaN(d.getTime()) ? null : d;
}

// Exclui e depois tira do R2 os arquivos que ficaram sem nenhum anexo apontando para eles
async function apagandoArquivos(onde: Prisma.CartaoAnexoWhereInput, excluir: () => Promise<unknown>) {
  const chaves = [...new Set((await prisma.cartaoAnexo.findMany({ where: { ...onde, chave: { not: null } }, select: { chave: true } })).map((a) => a.chave!))];
  await excluir();
  if (!chaves.length || !r2Configurado()) return;
  // cópias de cartão compartilham o arquivo: só sai do R2 o que ninguém mais usa
  const usados = new Set((await prisma.cartaoAnexo.findMany({ where: { chave: { in: chaves } }, select: { chave: true } })).map((a) => a.chave));
  await apagarArquivos(chaves.filter((c) => !usados.has(c))).catch((e) => console.error("apagar arquivos do R2", e));
}

async function registrar(quadroId: string, cartaoId: string | null, autor: string, frase: string) {
  await prisma.cartaoAtividade.create({ data: { quadroId, cartaoId, tipo: "acao", texto: frase, autor } });
}

async function cartaoComQuadro(cartaoId: string) {
  const cartao = await prisma.cartao.findUnique({
    where: { id: cartaoId },
    include: { lista: { select: { id: true, nome: true, quadroId: true } } },
  });
  if (!cartao) notFound();
  return cartao;
}

// --- Quadros ---

export async function criarQuadro(formData: FormData) {
  await exigirAcessoAoQuadro();
  const nome = texto(formData.get("nome"), 120);
  if (!nome) redirect("/painel/quadros");
  const cor = texto(formData.get("cor"), 20);
  const quadro = await prisma.quadro.create({
    data: {
      nome,
      cor: fundoValido(cor) ? cor : "oceano",
      listas: {
        create: [
          { nome: "A fazer", pos: 65536 },
          { nome: "Em andamento", pos: 131072 },
          { nome: "Concluído", pos: 196608 },
        ],
      },
    },
  });
  redirect(`/painel/quadros/${quadro.id}`);
}

export async function excluirQuadro(formData: FormData) {
  await exigirAcessoAoQuadro();
  const id = texto(formData.get("id"));
  await apagandoArquivos({ cartao: { lista: { quadroId: id } } }, () => prisma.quadro.deleteMany({ where: { id } }));
  redirect("/painel/quadros");
}

export async function atualizarQuadro(quadroId: string, dados: { nome?: string; descricao?: string; cor?: string }) {
  await exigirAcessoAoQuadro();
  const data: { nome?: string; descricao?: string; cor?: string } = {};
  if (dados.nome !== undefined && texto(dados.nome, 120)) data.nome = texto(dados.nome, 120);
  if (dados.descricao !== undefined) data.descricao = String(dados.descricao).slice(0, 20000);
  if (dados.cor !== undefined && fundoValido(dados.cor)) data.cor = dados.cor;
  await prisma.quadro.updateMany({ where: { id: quadroId }, data });
  atualizarTela();
}

// --- Listas ---

export async function criarLista(quadroId: string, nome: string) {
  await exigirAcessoAoQuadro();
  const limpo = texto(nome, 120);
  if (!limpo) return;
  const ultima = await prisma.quadroLista.findFirst({ where: { quadroId, arquivada: false }, orderBy: { pos: "desc" } });
  await prisma.quadroLista.create({ data: { quadroId, nome: limpo, pos: posEntre(ultima?.pos ?? null, null) } });
  atualizarTela();
}

export async function atualizarLista(listaId: string, dados: { nome?: string; cor?: string | null; arquivada?: boolean }) {
  await exigirAcessoAoQuadro();
  const data: { nome?: string; cor?: string | null; arquivada?: boolean } = {};
  if (dados.nome !== undefined && texto(dados.nome, 120)) data.nome = texto(dados.nome, 120);
  if (dados.cor !== undefined) data.cor = dados.cor && CORES_CAPA.includes(dados.cor) ? dados.cor : null;
  if (dados.arquivada !== undefined) data.arquivada = dados.arquivada;
  await prisma.quadroLista.updateMany({ where: { id: listaId }, data });
  atualizarTela();
}

export async function moverLista(listaId: string, pos: number) {
  await exigirAcessoAoQuadro();
  if (!Number.isFinite(pos)) return;
  await prisma.quadroLista.updateMany({ where: { id: listaId }, data: { pos } });
  atualizarTela();
}

export async function excluirLista(listaId: string) {
  await exigirAcessoAoQuadro();
  await apagandoArquivos({ cartao: { listaId } }, () => prisma.quadroLista.deleteMany({ where: { id: listaId } }));
  atualizarTela();
}

export async function copiarLista(listaId: string, nome: string) {
  await exigirAcessoAoQuadro();
  const lista = await prisma.quadroLista.findUnique({
    where: { id: listaId },
    include: {
      cartoes: {
        where: { arquivado: false },
        include: { etiquetas: true, membros: true, checklists: { include: { itens: true } } },
      },
    },
  });
  if (!lista) return;
  const proxima = await prisma.quadroLista.findFirst({
    where: { quadroId: lista.quadroId, arquivada: false, pos: { gt: lista.pos } },
    orderBy: { pos: "asc" },
  });
  await prisma.quadroLista.create({
    data: {
      quadroId: lista.quadroId,
      nome: texto(nome, 120) || lista.nome,
      cor: lista.cor,
      pos: posEntre(lista.pos, proxima?.pos ?? null),
      cartoes: {
        create: lista.cartoes.map((c) => ({
          titulo: c.titulo,
          descricao: c.descricao,
          pos: c.pos,
          inicio: c.inicio,
          entrega: c.entrega,
          capaCor: c.capaCor,
          capaCheia: c.capaCheia,
          etiquetas: { connect: c.etiquetas.map((e) => ({ id: e.id })) },
          membros: { connect: c.membros.map((m) => ({ id: m.id })) },
          checklists: {
            create: c.checklists.map((k) => ({
              nome: k.nome,
              pos: k.pos,
              itens: { create: k.itens.map((i) => ({ nome: i.nome, pos: i.pos, feito: i.feito })) },
            })),
          },
        })),
      },
    },
  });
  atualizarTela();
}

export async function moverTodosOsCartoes(deListaId: string, paraListaId: string) {
  await exigirAcessoAoQuadro();
  if (deListaId === paraListaId) return;
  const ultimo = await prisma.cartao.findFirst({ where: { listaId: paraListaId }, orderBy: { pos: "desc" } });
  const cartoes = await prisma.cartao.findMany({ where: { listaId: deListaId, arquivado: false }, orderBy: { pos: "asc" } });
  let pos = ultimo?.pos ?? 0;
  await prisma.$transaction(
    cartoes.map((c) => {
      pos += 65536;
      return prisma.cartao.update({ where: { id: c.id }, data: { listaId: paraListaId, pos } });
    }),
  );
  atualizarTela();
}

export async function arquivarCartoesDaLista(listaId: string) {
  await exigirAcessoAoQuadro();
  await prisma.cartao.updateMany({ where: { listaId }, data: { arquivado: true } });
  atualizarTela();
}

export async function ordenarLista(listaId: string, criterio: "recentes" | "antigos" | "nome" | "entrega") {
  await exigirAcessoAoQuadro();
  const cartoes = await prisma.cartao.findMany({ where: { listaId, arquivado: false } });
  const ordenados = [...cartoes].sort((a, b) => {
    if (criterio === "recentes") return b.criadoEm.getTime() - a.criadoEm.getTime();
    if (criterio === "antigos") return a.criadoEm.getTime() - b.criadoEm.getTime();
    if (criterio === "nome") return a.titulo.localeCompare(b.titulo, "pt-BR");
    return (a.entrega?.getTime() ?? Infinity) - (b.entrega?.getTime() ?? Infinity);
  });
  await prisma.$transaction(ordenados.map((c, i) => prisma.cartao.update({ where: { id: c.id }, data: { pos: (i + 1) * 65536 } })));
  atualizarTela();
}

// --- Cartões ---

export async function criarCartao(listaId: string, titulo: string, noTopo = false) {
  const sessao = await exigirAcessoAoQuadro();
  const limpo = texto(titulo, 300);
  if (!limpo) return;
  const lista = await prisma.quadroLista.findUnique({ where: { id: listaId } });
  if (!lista) return;
  const vizinho = await prisma.cartao.findFirst({ where: { listaId }, orderBy: { pos: noTopo ? "asc" : "desc" } });
  const cartao = await prisma.cartao.create({
    data: { listaId, titulo: limpo, pos: noTopo ? posEntre(null, vizinho?.pos ?? null) : posEntre(vizinho?.pos ?? null, null) },
  });
  await registrar(lista.quadroId, cartao.id, autorDa(sessao), `adicionou este cartão a ${lista.nome}`);
  atualizarTela();
}

export async function moverCartao(cartaoId: string, listaId: string, pos: number) {
  const sessao = await exigirAcessoAoQuadro();
  if (!Number.isFinite(pos)) return;
  const [cartao, lista] = await Promise.all([
    prisma.cartao.findUnique({
      where: { id: cartaoId },
      include: { lista: { select: { nome: true, quadroId: true } }, etiquetas: true, membros: true },
    }),
    prisma.quadroLista.findUnique({ where: { id: listaId }, select: { nome: true, quadroId: true } }),
  ]);
  if (!cartao || !lista) return;
  const outroQuadro = cartao.lista.quadroId !== lista.quadroId;
  if (outroQuadro) {
    // como no Trello: etiquetas e membros seguem para as iguais (nome e cor) do quadro de destino
    const [etiquetas, membros] = await Promise.all([
      prisma.etiqueta.findMany({ where: { quadroId: lista.quadroId } }),
      prisma.quadroMembro.findMany({ where: { quadroId: lista.quadroId } }),
    ]);
    const etiquetasDestino = cartao.etiquetas
      .map((e) => etiquetas.find((d) => d.nome === e.nome && d.cor === e.cor))
      .filter((e) => e !== undefined);
    const membrosDestino = cartao.membros.map((m) => membros.find((d) => d.nome === m.nome)).filter((m) => m !== undefined);
    await prisma.cartao.update({
      where: { id: cartaoId },
      data: {
        listaId,
        pos,
        etiquetas: { set: etiquetasDestino.map((e) => ({ id: e.id })) },
        membros: { set: membrosDestino.map((m) => ({ id: m.id })) },
      },
    });
    await prisma.cartaoAtividade.updateMany({ where: { cartaoId }, data: { quadroId: lista.quadroId } });
  } else {
    await prisma.cartao.update({ where: { id: cartaoId }, data: { listaId, pos } });
  }
  if (cartao.listaId !== listaId) {
    await registrar(lista.quadroId, cartaoId, autorDa(sessao), `moveu este cartão de ${cartao.lista.nome} para ${lista.nome}`);
  }
  atualizarTela();
}

// Listas de outro quadro, para os balões de mover e copiar
export async function listasDoQuadro(quadroId: string) {
  await exigirAcessoAoQuadro();
  const listas = await prisma.quadroLista.findMany({
    where: { quadroId, arquivada: false },
    orderBy: { pos: "asc" },
    select: { id: true, nome: true, cartoes: { where: { arquivado: false }, select: { id: true, pos: true }, orderBy: { pos: "asc" } } },
  });
  return listas;
}

export async function anexarLink(cartaoId: string, url: string, nome: string) {
  const sessao = await exigirAcessoAoQuadro();
  const link = texto(url, 2000);
  if (!/^https?:\/\//i.test(link)) return;
  const cartao = await cartaoComQuadro(cartaoId);
  const titulo = texto(nome, 200) || link;
  await prisma.cartaoAnexo.create({ data: { cartaoId, nome: titulo, mime: "text/uri-list", tamanho: 0, url: link } });
  await registrar(cartao.lista.quadroId, cartaoId, autorDa(sessao), `anexou ${titulo} a este cartão`);
  atualizarTela();
}

type CamposCartao = {
  titulo?: string;
  descricao?: string;
  concluido?: boolean;
  arquivado?: boolean;
  inicio?: string | null;
  entrega?: string | null;
  capaAnexoId?: string | null;
  capaCor?: string | null;
  capaCheia?: boolean;
};

export async function atualizarCartao(cartaoId: string, dados: CamposCartao) {
  const sessao = await exigirAcessoAoQuadro();
  const cartao = await cartaoComQuadro(cartaoId);
  const autor = autorDa(sessao);
  const quadroId = cartao.lista.quadroId;
  const data: {
    titulo?: string;
    descricao?: string;
    concluido?: boolean;
    arquivado?: boolean;
    inicio?: Date | null;
    entrega?: Date | null;
    capaAnexoId?: string | null;
    capaCor?: string | null;
    capaCheia?: boolean;
  } = {};

  if (dados.titulo !== undefined && texto(dados.titulo, 300)) data.titulo = texto(dados.titulo, 300);
  if (dados.descricao !== undefined) data.descricao = String(dados.descricao).slice(0, 20000);
  if (dados.concluido !== undefined) data.concluido = dados.concluido;
  if (dados.arquivado !== undefined) data.arquivado = dados.arquivado;
  if (dados.inicio !== undefined) data.inicio = dataOuNull(dados.inicio);
  if (dados.entrega !== undefined) data.entrega = dataOuNull(dados.entrega);
  if (dados.capaCheia !== undefined) data.capaCheia = dados.capaCheia;
  if (dados.capaCor !== undefined) {
    data.capaCor = dados.capaCor && CORES_CAPA.includes(dados.capaCor) ? dados.capaCor : null;
    if (data.capaCor) data.capaAnexoId = null;
  }
  if (dados.capaAnexoId !== undefined) {
    if (dados.capaAnexoId) {
      const anexo = await prisma.cartaoAnexo.findUnique({ where: { id: dados.capaAnexoId }, select: { cartaoId: true } });
      if (anexo?.cartaoId !== cartaoId) return;
      data.capaCor = null;
    }
    data.capaAnexoId = dados.capaAnexoId;
  }

  await prisma.cartao.update({ where: { id: cartaoId }, data });

  if (dados.concluido !== undefined && dados.concluido !== cartao.concluido) {
    await registrar(quadroId, cartaoId, autor, dados.concluido ? "marcou este cartão como concluído" : "marcou este cartão como não concluído");
  }
  if (dados.arquivado !== undefined && dados.arquivado !== cartao.arquivado) {
    await registrar(quadroId, cartaoId, autor, dados.arquivado ? "arquivou este cartão" : "enviou este cartão para o quadro");
  }
  if (data.entrega !== undefined && data.entrega?.getTime() !== cartao.entrega?.getTime()) {
    await registrar(quadroId, cartaoId, autor, data.entrega ? "alterou a data de entrega deste cartão" : "removeu a data de entrega deste cartão");
  }
  atualizarTela();
}

export async function copiarCartao(
  cartaoId: string,
  destino: { titulo: string; listaId: string; indice: number },
  manter: { etiquetas: boolean; membros: boolean; checklists: boolean; anexos: boolean },
) {
  const sessao = await exigirAcessoAoQuadro();
  const original = await prisma.cartao.findUnique({
    where: { id: cartaoId },
    include: { etiquetas: true, membros: true, checklists: { include: { itens: true } }, anexos: true, lista: true },
  });
  const lista = await prisma.quadroLista.findUnique({ where: { id: destino.listaId } });
  if (!original || !lista) return;
  const mesmoQuadro = lista.quadroId === original.lista.quadroId;
  const vizinhos = await prisma.cartao.findMany({ where: { listaId: lista.id, arquivado: false }, orderBy: { pos: "asc" } });
  const indice = Math.max(0, Math.min(destino.indice, vizinhos.length));
  const novo = await prisma.cartao.create({
    data: {
      listaId: lista.id,
      titulo: texto(destino.titulo, 300) || original.titulo,
      descricao: original.descricao,
      pos: posEntre(vizinhos[indice - 1]?.pos ?? null, vizinhos[indice]?.pos ?? null),
      inicio: original.inicio,
      entrega: original.entrega,
      capaCor: original.capaCor,
      capaCheia: original.capaCheia,
      // etiquetas e membros são do quadro: só copiam dentro do mesmo quadro
      etiquetas: manter.etiquetas && mesmoQuadro ? { connect: original.etiquetas.map((e) => ({ id: e.id })) } : undefined,
      membros: manter.membros && mesmoQuadro ? { connect: original.membros.map((m) => ({ id: m.id })) } : undefined,
      checklists: manter.checklists
        ? {
            create: original.checklists.map((k) => ({
              nome: k.nome,
              pos: k.pos,
              itens: { create: k.itens.map((i) => ({ nome: i.nome, pos: i.pos, feito: i.feito })) },
            })),
          }
        : undefined,
      anexos: manter.anexos
        ? { create: original.anexos.map((a) => ({ nome: a.nome, mime: a.mime, tamanho: a.tamanho, dados: a.dados, chave: a.chave, url: a.url })) }
        : undefined,
    },
    include: { anexos: { orderBy: { criadoEm: "asc" } } },
  });
  // a capa copiada aponta para a cópia do anexo
  if (manter.anexos && original.capaAnexoId) {
    const i = original.anexos.findIndex((a) => a.id === original.capaAnexoId);
    if (i >= 0 && novo.anexos[i]) await prisma.cartao.update({ where: { id: novo.id }, data: { capaAnexoId: novo.anexos[i].id } });
  }
  await registrar(lista.quadroId, novo.id, autorDa(sessao), `copiou este cartão de ${original.titulo} em ${original.lista.nome}`);
  atualizarTela();
}

export async function excluirCartao(cartaoId: string) {
  await exigirAcessoAoQuadro();
  await apagandoArquivos({ cartaoId }, () => prisma.cartao.deleteMany({ where: { id: cartaoId } }));
  atualizarTela();
}

export async function excluirAnexo(anexoId: string) {
  const sessao = await exigirAcessoAoQuadro();
  const anexo = await prisma.cartaoAnexo.findUnique({
    where: { id: anexoId },
    select: { cartaoId: true, nome: true, chave: true, cartao: { select: { lista: { select: { quadroId: true } } } } },
  });
  if (!anexo) return;
  await prisma.$transaction([
    prisma.cartao.updateMany({ where: { id: anexo.cartaoId, capaAnexoId: anexoId }, data: { capaAnexoId: null } }),
    prisma.cartaoAnexo.delete({ where: { id: anexoId } }),
  ]);
  await apagarArquivoSeSozinho(anexo.chave);
  await registrar(anexo.cartao.lista.quadroId, anexo.cartaoId, autorDa(sessao), `excluiu o anexo ${anexo.nome} deste cartão`);
  atualizarTela();
}

export async function renomearAnexo(anexoId: string, nome: string) {
  await exigirAcessoAoQuadro();
  const limpo = texto(nome, 200);
  if (!limpo) return;
  await prisma.cartaoAnexo.updateMany({ where: { id: anexoId }, data: { nome: limpo } });
  atualizarTela();
}

// --- Etiquetas ---

export async function alternarEtiqueta(cartaoId: string, etiquetaId: string, marcar: boolean) {
  await exigirAcessoAoQuadro();
  const [cartao, etiqueta] = await Promise.all([
    cartaoComQuadro(cartaoId),
    prisma.etiqueta.findUnique({ where: { id: etiquetaId }, select: { quadroId: true } }),
  ]);
  if (!etiqueta || cartao.lista.quadroId !== etiqueta.quadroId) return;
  await prisma.cartao.update({
    where: { id: cartaoId },
    data: { etiquetas: marcar ? { connect: { id: etiquetaId } } : { disconnect: { id: etiquetaId } } },
  });
  atualizarTela();
}

function corValida(cor: string) {
  return cor in CORES_ETIQUETA ? cor : COR_ETIQUETA_PADRAO;
}

export async function criarEtiqueta(quadroId: string, nome: string, cor: string, cartaoId?: string) {
  await exigirAcessoAoQuadro();
  await prisma.etiqueta.create({
    data: {
      quadroId,
      nome: texto(nome, 80),
      cor: corValida(cor),
      // criada de dentro de um cartão, já entra marcada nele (como no Trello)
      cartoes: cartaoId ? { connect: { id: cartaoId } } : undefined,
    },
  });
  atualizarTela();
}

export async function editarEtiqueta(etiquetaId: string, nome: string, cor: string) {
  await exigirAcessoAoQuadro();
  await prisma.etiqueta.updateMany({ where: { id: etiquetaId }, data: { nome: texto(nome, 80), cor: corValida(cor) } });
  atualizarTela();
}

export async function excluirEtiqueta(etiquetaId: string) {
  await exigirAcessoAoQuadro();
  await prisma.etiqueta.deleteMany({ where: { id: etiquetaId } });
  atualizarTela();
}

// --- Membros ---

export async function alternarMembro(cartaoId: string, membroId: string, marcar: boolean) {
  await exigirAcessoAoQuadro();
  const [cartao, membro] = await Promise.all([
    cartaoComQuadro(cartaoId),
    prisma.quadroMembro.findUnique({ where: { id: membroId }, select: { quadroId: true } }),
  ]);
  if (!membro || cartao.lista.quadroId !== membro.quadroId) return;
  await prisma.cartao.update({
    where: { id: cartaoId },
    data: { membros: marcar ? { connect: { id: membroId } } : { disconnect: { id: membroId } } },
  });
  atualizarTela();
}

export async function criarMembro(quadroId: string, nome: string, cartaoId?: string) {
  await exigirAcessoAoQuadro();
  const limpo = texto(nome, 80);
  if (!limpo) return;
  const membro = await prisma.quadroMembro.upsert({
    where: { quadroId_nome: { quadroId, nome: limpo } },
    create: { quadroId, nome: limpo },
    update: {},
  });
  if (cartaoId) await prisma.cartao.update({ where: { id: cartaoId }, data: { membros: { connect: { id: membro.id } } } });
  atualizarTela();
}

export async function excluirMembro(membroId: string) {
  await exigirAcessoAoQuadro();
  await prisma.quadroMembro.deleteMany({ where: { id: membroId } });
  atualizarTela();
}

// "Ingressar": quem está no painel entra como membro do cartão
export async function ingressarNoCartao(cartaoId: string) {
  const sessao = await exigirAcessoAoQuadro();
  const cartao = await cartaoComQuadro(cartaoId);
  const nome = autorDa(sessao);
  const membro = await prisma.quadroMembro.upsert({
    where: { quadroId_nome: { quadroId: cartao.lista.quadroId, nome } },
    create: { quadroId: cartao.lista.quadroId, nome },
    update: {},
  });
  await prisma.cartao.update({ where: { id: cartaoId }, data: { membros: { connect: { id: membro.id } } } });
  await registrar(cartao.lista.quadroId, cartaoId, nome, "ingressou neste cartão");
  atualizarTela();
}

// --- Checklists ---

export async function criarChecklist(cartaoId: string, nome: string, copiarDe?: string) {
  const sessao = await exigirAcessoAoQuadro();
  const cartao = await cartaoComQuadro(cartaoId);
  const limpo = texto(nome, 200) || "Checklist";
  const ultima = await prisma.checklist.findFirst({ where: { cartaoId }, orderBy: { pos: "desc" } });
  const modelo = copiarDe
    ? await prisma.checklist.findUnique({ where: { id: copiarDe }, include: { itens: { orderBy: { pos: "asc" } } } })
    : null;
  await prisma.checklist.create({
    data: {
      cartaoId,
      nome: limpo,
      pos: posEntre(ultima?.pos ?? null, null),
      itens: modelo ? { create: modelo.itens.map((i) => ({ nome: i.nome, pos: i.pos })) } : undefined,
    },
  });
  await registrar(cartao.lista.quadroId, cartaoId, autorDa(sessao), `adicionou ${limpo} a este cartão`);
  atualizarTela();
}

export async function renomearChecklist(checklistId: string, nome: string) {
  await exigirAcessoAoQuadro();
  const limpo = texto(nome, 200);
  if (!limpo) return;
  await prisma.checklist.updateMany({ where: { id: checklistId }, data: { nome: limpo } });
  atualizarTela();
}

export async function excluirChecklist(checklistId: string) {
  await exigirAcessoAoQuadro();
  await prisma.checklist.deleteMany({ where: { id: checklistId } });
  atualizarTela();
}

export async function criarItem(checklistId: string, nome: string) {
  await exigirAcessoAoQuadro();
  const limpo = texto(nome, 500);
  if (!limpo) return;
  const ultimo = await prisma.checklistItem.findFirst({ where: { checklistId }, orderBy: { pos: "desc" } });
  await prisma.checklistItem.create({ data: { checklistId, nome: limpo, pos: posEntre(ultimo?.pos ?? null, null) } });
  atualizarTela();
}

export async function atualizarItem(itemId: string, dados: { nome?: string; feito?: boolean }) {
  const sessao = await exigirAcessoAoQuadro();
  const item = await prisma.checklistItem.findUnique({
    where: { id: itemId },
    include: { checklist: { select: { cartaoId: true, cartao: { select: { lista: { select: { quadroId: true } } } } } } },
  });
  if (!item) return;
  const data: { nome?: string; feito?: boolean } = {};
  if (dados.nome !== undefined && texto(dados.nome, 500)) data.nome = texto(dados.nome, 500);
  if (dados.feito !== undefined) data.feito = dados.feito;
  await prisma.checklistItem.update({ where: { id: itemId }, data });
  if (dados.feito && !item.feito) {
    await registrar(item.checklist.cartao.lista.quadroId, item.checklist.cartaoId, autorDa(sessao), `concluiu ${item.nome} neste cartão`);
  }
  atualizarTela();
}

export async function excluirItem(itemId: string) {
  await exigirAcessoAoQuadro();
  await prisma.checklistItem.deleteMany({ where: { id: itemId } });
  atualizarTela();
}

// --- Comentários e atividade ---

export type AtividadeDados = {
  id: string;
  tipo: string;
  texto: string;
  autor: string;
  criadoEm: string;
  editado: boolean;
  cartao: { id: string; titulo: string } | null;
};

export async function atividadesDoCartao(cartaoId: string): Promise<AtividadeDados[]> {
  await exigirAcessoAoQuadro();
  const atividades = await prisma.cartaoAtividade.findMany({ where: { cartaoId }, orderBy: { criadoEm: "desc" }, take: 200 });
  return atividades.map((a) => ({
    id: a.id,
    tipo: a.tipo,
    texto: a.texto,
    autor: a.autor,
    criadoEm: a.criadoEm.toISOString(),
    editado: !!a.editadoEm,
    cartao: null,
  }));
}

export async function atividadesDoQuadro(quadroId: string): Promise<AtividadeDados[]> {
  await exigirAcessoAoQuadro();
  const atividades = await prisma.cartaoAtividade.findMany({
    where: { quadroId },
    orderBy: { criadoEm: "desc" },
    take: 100,
    include: { cartao: { select: { id: true, titulo: true } } },
  });
  return atividades.map((a) => ({
    id: a.id,
    tipo: a.tipo,
    texto: a.texto,
    autor: a.autor,
    criadoEm: a.criadoEm.toISOString(),
    editado: !!a.editadoEm,
    cartao: a.cartao,
  }));
}

export async function comentar(cartaoId: string, comentario: string) {
  const sessao = await exigirAcessoAoQuadro();
  const limpo = String(comentario ?? "").trim().slice(0, 16384);
  if (!limpo) return;
  const cartao = await cartaoComQuadro(cartaoId);
  await prisma.cartaoAtividade.create({
    data: { quadroId: cartao.lista.quadroId, cartaoId, tipo: "comentario", texto: limpo, autor: autorDa(sessao) },
  });
  atualizarTela();
}

// Cada um edita e apaga só os próprios comentários; o gestor apaga qualquer um
export async function editarComentario(atividadeId: string, comentario: string) {
  const sessao = await exigirAcessoAoQuadro();
  const limpo = String(comentario ?? "").trim().slice(0, 16384);
  if (!limpo) return;
  await prisma.cartaoAtividade.updateMany({
    where: { id: atividadeId, tipo: "comentario", autor: autorDa(sessao) },
    data: { texto: limpo, editadoEm: new Date() },
  });
  atualizarTela();
}

export async function excluirComentario(atividadeId: string) {
  const sessao = await exigirAcessoAoQuadro();
  await prisma.cartaoAtividade.deleteMany({
    where: { id: atividadeId, tipo: "comentario", ...(sessao.gestor ? {} : { autor: autorDa(sessao) }) },
  });
  atualizarTela();
}

// --- Leituras sob demanda (o quadro carrega só o resumo dos cartões) ---

export async function lerDetalhes(cartaoId: string): Promise<DetalhesCartao | null> {
  await exigirAcessoAoQuadro();
  return detalhesDoCartao(cartaoId);
}

// Cartões arquivados e os das listas arquivadas, para "Itens arquivados"
export async function arquivadosDoQuadro(quadroId: string): Promise<CartaoComLista[]> {
  await exigirAcessoAoQuadro();
  return resumosDosCartoes({ lista: { quadroId }, OR: [{ arquivado: true }, { lista: { arquivada: true } }] });
}

// Um cartão que não está à vista no quadro (aberto pelo link, por exemplo)
export async function cartaoAvulso(quadroId: string, cartaoId: string): Promise<CartaoComLista | null> {
  await exigirAcessoAoQuadro();
  const [cartao] = await resumosDosCartoes({ id: cartaoId, lista: { quadroId } });
  return cartao ?? null;
}

// Checklists do quadro, para o "Copiar itens de…" do balão de checklist
export async function checklistsDoQuadro(quadroId: string) {
  await exigirAcessoAoQuadro();
  const checklists = await prisma.checklist.findMany({
    where: { cartao: { lista: { quadroId }, arquivado: false } },
    take: 500,
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, cartao: { select: { titulo: true } }, _count: { select: { itens: true } } },
  });
  return checklists.filter((k) => k._count.itens > 0).map((k) => ({ id: k.id, nome: k.nome, cartao: k.cartao.titulo }));
}
