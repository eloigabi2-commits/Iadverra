import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { sessaoAtual, veTudo } from "@/lib/painel-auth";
import ListaDeQuadros from "@/components/quadro/ListaDeQuadros";

export default async function Quadros() {
  const sessao = await sessaoAtual();
  if (!sessao) redirect("/painel/login");
  if (!veTudo(sessao)) notFound();

  const quadros = await prisma.quadro.findMany({
    orderBy: { criadoEm: "asc" },
    include: {
      listas: { where: { arquivada: false }, select: { _count: { select: { cartoes: { where: { arquivado: false } } } } } },
    },
  });

  return (
    <ListaDeQuadros
      quadros={quadros.map((q) => ({
        id: q.id,
        nome: q.nome,
        cor: q.cor,
        listas: q.listas.length,
        cartoes: q.listas.reduce((s, l) => s + l._count.cartoes, 0),
      }))}
    />
  );
}
