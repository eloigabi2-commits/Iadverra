import { prisma } from "@/lib/prisma";
import { sessaoAtual, veTudo } from "@/lib/painel-auth";
import { linkAssinado } from "@/lib/arquivos";

// Só estes abrem no navegador; o resto sempre baixa, para um HTML enviado
// como anexo não rodar dentro do painel
const ABRE_NO_NAVEGADOR = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);

export async function GET(req: Request, ctx: RouteContext<"/api/painel/anexos/[id]">) {
  const sessao = await sessaoAtual();
  if (!sessao || !veTudo(sessao)) return new Response("não autorizado", { status: 401 });

  const { id } = await ctx.params;
  const anexo = await prisma.cartaoAnexo.findUnique({
    where: { id },
    select: { nome: true, mime: true, chave: true, url: true, dados: true },
  });
  if (!anexo) return new Response("não encontrado", { status: 404 });
  const baixar = new URL(req.url).searchParams.has("baixar");

  // no R2: manda para um link assinado que vale 1 hora (o bucket é privado)
  if (anexo.chave) {
    const destino = await linkAssinado(anexo.chave, anexo.nome, anexo.mime, baixar);
    return new Response(null, { status: 302, headers: { Location: destino, "Cache-Control": "private, max-age=3000" } });
  }

  // veio do Trello e ainda não foi transferido: abre o link original (pede login no Trello)
  if (!anexo.dados) return anexo.url ? Response.redirect(anexo.url, 302) : new Response("sem arquivo", { status: 404 });

  // anexos antigos guardados no próprio banco
  const inline = ABRE_NO_NAVEGADOR.has(anexo.mime) && !baixar;
  return new Response(Buffer.from(anexo.dados), {
    headers: {
      "Content-Type": inline ? anexo.mime : "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(anexo.nome)}`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
