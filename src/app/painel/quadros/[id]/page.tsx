import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { sessaoAtual, veTudo } from "@/lib/painel-auth";
import { resumosDosCartoes } from "@/lib/quadro-dados";
import QuadroKanban from "@/components/quadro/QuadroKanban";
import type { QuadroDados } from "@/components/quadro/tipos";

export default async function Quadro(props: PageProps<"/painel/quadros/[id]">) {
  const sessao = await sessaoAtual();
  if (!sessao) redirect("/painel/login");
  if (!veTudo(sessao)) notFound();

  const { id } = await props.params;
  const busca = await props.searchParams;
  const [quadro, quadros] = await Promise.all([
    prisma.quadro.findUnique({
      where: { id },
      include: {
        etiquetas: { orderBy: [{ cor: "asc" }, { nome: "asc" }] },
        membros: { orderBy: { nome: "asc" } },
        listas: { orderBy: { pos: "asc" } },
      },
    }),
    prisma.quadro.findMany({ orderBy: { criadoEm: "asc" }, select: { id: true, nome: true, cor: true } }),
  ]);
  if (!quadro) notFound();

  // só os cartões à vista: os arquivados (e os de listas arquivadas) carregam em "Itens arquivados"
  const abertas = quadro.listas.filter((l) => !l.arquivada).map((l) => l.id);
  const cartoes = await resumosDosCartoes({ listaId: { in: abertas }, arquivado: false });
  const porLista = new Map<string, typeof cartoes>();
  for (const c of cartoes) {
    const lista = porLista.get(c.listaId);
    if (lista) lista.push(c);
    else porLista.set(c.listaId, [c]);
  }

  const dados: QuadroDados = {
    id: quadro.id,
    nome: quadro.nome,
    descricao: quadro.descricao,
    cor: quadro.cor,
    etiquetas: quadro.etiquetas.map((e) => ({ id: e.id, nome: e.nome, cor: e.cor })),
    membros: quadro.membros.map((m) => ({ id: m.id, nome: m.nome })),
    listas: quadro.listas.map((l) => ({
      id: l.id,
      nome: l.nome,
      pos: l.pos,
      cor: l.cor,
      arquivada: l.arquivada,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      cartoes: (porLista.get(l.id) ?? []).map(({ listaId, ...c }) => c),
    })),
  };

  return (
    // key: ao trocar de quadro, tudo recomeça (filtro, cartão aberto, balões)
    <QuadroKanban
      key={dados.id}
      quadro={dados}
      quadros={quadros}
      autor={sessao.gestor ? "Gestor" : sessao.atendente.nome}
      cartaoInicial={typeof busca.c === "string" ? busca.c : null}
    />
  );
}
