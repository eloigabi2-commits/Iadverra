import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { sessaoAtual, veTudo } from "@/lib/painel-auth";
import { baixarAnexos, importarAtividades, importarCartoes, importarEstrutura, importarHistoricoDaApi } from "@/lib/importar-trello";
import type { ImportAtividade, ImportCartao, ImportEstrutura } from "@/lib/trello-formato";

// Um lote por chamada: a tela de importação lê o arquivo do Trello no navegador e
// manda aos poucos, para caber no limite de 4,5 MB por envio da Vercel
export const maxDuration = 60;

type Pedido =
  | { etapa: "estrutura"; estrutura: ImportEstrutura }
  | { etapa: "cartoes"; quadroId: string; cartoes: ImportCartao[] }
  | { etapa: "atividades"; quadroId: string; atividades: ImportAtividade[] }
  | { etapa: "historico"; quadroId: string; chave: string; token: string; antes: string | null }
  | { etapa: "anexos"; quadroId: string; chave: string; token: string }
  | { etapa: "fim" };

export async function POST(req: Request) {
  const sessao = await sessaoAtual();
  if (!sessao || !veTudo(sessao)) return NextResponse.json({ erro: "não autorizado" }, { status: 401 });

  const pedido = (await req.json().catch(() => null)) as Pedido | null;
  if (!pedido?.etapa) return NextResponse.json({ erro: "envio inválido" }, { status: 400 });

  try {
    switch (pedido.etapa) {
      case "estrutura":
        return NextResponse.json({ quadroId: await importarEstrutura(pedido.estrutura) });
      case "cartoes":
        return NextResponse.json({ gravados: await importarCartoes(pedido.quadroId, pedido.cartoes) });
      case "atividades":
        return NextResponse.json({ gravados: await importarAtividades(pedido.quadroId, pedido.atividades) });
      case "historico":
        return NextResponse.json(await importarHistoricoDaApi(pedido.quadroId, { chave: pedido.chave, token: pedido.token }, pedido.antes));
      case "anexos":
        return NextResponse.json(await baixarAnexos(pedido.quadroId, { chave: pedido.chave, token: pedido.token }));
      case "fim":
        revalidatePath("/painel/quadros", "layout");
        return NextResponse.json({ ok: true });
    }
  } catch (erro) {
    console.error("importar Trello", erro);
    return NextResponse.json({ erro: erro instanceof Error ? erro.message : "falha ao gravar" }, { status: 500 });
  }
  return NextResponse.json({ erro: "etapa desconhecida" }, { status: 400 });
}
