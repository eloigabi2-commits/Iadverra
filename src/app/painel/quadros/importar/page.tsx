import { notFound, redirect } from "next/navigation";
import { sessaoAtual, veTudo } from "@/lib/painel-auth";
import ImportarTrello from "@/components/quadro/ImportarTrello";

export default async function Importar() {
  const sessao = await sessaoAtual();
  if (!sessao) redirect("/painel/login");
  if (!veTudo(sessao)) notFound();
  return <ImportarTrello />;
}
