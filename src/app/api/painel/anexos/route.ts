import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { guardarArquivo, r2Configurado } from "@/lib/arquivos";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sessaoAtual, veTudo } from "@/lib/painel-auth";
import { ANEXO_MAX_BYTES } from "@/lib/quadro";

// Anexo de cartão do quadro. Vai por rota (e não por Server Action) porque as
// actions aceitam só 1 MB de corpo.
export async function POST(req: Request) {
  const sessao = await sessaoAtual();
  if (!sessao || !veTudo(sessao)) return NextResponse.json({ erro: "não autorizado" }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const cartaoId = String(form?.get("cartaoId") ?? "");
  const arquivo = form?.get("arquivo");
  if (!cartaoId || !(arquivo instanceof File)) return NextResponse.json({ erro: "envio inválido" }, { status: 400 });
  if (arquivo.size === 0 || arquivo.size > ANEXO_MAX_BYTES) {
    return NextResponse.json({ erro: "arquivo acima de 4 MB" }, { status: 413 });
  }

  const cartao = await prisma.cartao.findUnique({
    where: { id: cartaoId },
    select: { id: true, capaAnexoId: true, capaCor: true, lista: { select: { quadroId: true } } },
  });
  if (!cartao) return NextResponse.json({ erro: "cartão não encontrado" }, { status: 404 });

  const mime = arquivo.type || "application/octet-stream";
  const nome = arquivo.name.slice(0, 200) || "arquivo";
  const corpo = new Uint8Array(await arquivo.arrayBuffer());
  // com o R2 configurado, o arquivo vai para lá; sem ele (desenvolvimento), fica no banco
  const id = randomUUID();
  const chave = r2Configurado() ? `anexos/${cartaoId}/${id}` : null;
  if (chave) await guardarArquivo(chave, corpo, mime, nome);
  const anexo = await prisma.cartaoAnexo.create({
    data: { id, cartaoId, nome, mime, tamanho: arquivo.size, chave, dados: chave ? null : corpo },
  });
  // como no Trello, a primeira imagem vira a capa (a capa que ficou só como link do Trello não aparece)
  const capaAtual = cartao.capaAnexoId
    ? await prisma.cartaoAnexo.findUnique({ where: { id: cartao.capaAnexoId }, select: { url: true, chave: true } })
    : null;
  if ((!capaAtual || (capaAtual.url && !capaAtual.chave)) && !cartao.capaCor && mime.startsWith("image/")) {
    await prisma.cartao.update({ where: { id: cartaoId }, data: { capaAnexoId: anexo.id } });
  }
  await prisma.cartaoAtividade.create({
    data: {
      quadroId: cartao.lista.quadroId,
      cartaoId,
      tipo: "acao",
      texto: `anexou ${anexo.nome} a este cartão`,
      autor: sessao.gestor ? "Gestor" : sessao.atendente.nome,
    },
  });

  revalidatePath("/painel/quadros/[id]", "page");
  return NextResponse.json({ ok: true, id: anexo.id });
}
