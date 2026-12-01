"use client";

import { corDaEtiqueta, textoDaEtiqueta } from "@/lib/quadro";
import { useQuadro } from "./contexto";
import { IconeMembro, IconeRelogio } from "./Icones";
import { Avatar, Checkbox } from "./Pecas";
import Popover from "./Popover";
import type { CartaoDados } from "./tipos";

export type Filtro = {
  texto: string;
  membros: string[];
  etiquetas: string[];
  datas: ("sem" | "atrasado" | "dia" | "semana" | "mes")[];
  status: "" | "concluido" | "aberto";
  exato: boolean;
};

export const FILTRO_VAZIO: Filtro = { texto: "", membros: [], etiquetas: [], datas: [], status: "", exato: false };
export const NENHUM = "__nenhum";

export function contarFiltros(f: Filtro): number {
  return (f.texto.trim() ? 1 : 0) + f.membros.length + f.etiquetas.length + f.datas.length + (f.status ? 1 : 0);
}

const DIA = 24 * 60 * 60 * 1000;

// Palavra-chave e status sempre somam; membros, etiquetas e datas seguem o modo (qualquer ou exato)
export function passaNoFiltro(c: CartaoDados, f: Filtro, agora = Date.now()): boolean {
  const termo = f.texto.trim().toLowerCase();
  if (termo && !c.titulo.toLowerCase().includes(termo)) return false;
  if (f.status === "concluido" && !c.concluido) return false;
  if (f.status === "aberto" && c.concluido) return false;

  const testes: boolean[] = [];
  for (const m of f.membros) testes.push(m === NENHUM ? c.membroIds.length === 0 : c.membroIds.includes(m));
  for (const e of f.etiquetas) testes.push(e === NENHUM ? c.etiquetaIds.length === 0 : c.etiquetaIds.includes(e));
  const entrega = c.entrega ? new Date(c.entrega).getTime() : null;
  for (const d of f.datas) {
    if (d === "sem") testes.push(entrega === null);
    else if (d === "atrasado") testes.push(entrega !== null && entrega < agora && !c.concluido);
    else {
      const limite = agora + (d === "dia" ? DIA : d === "semana" ? 7 * DIA : 30 * DIA);
      testes.push(entrega !== null && entrega >= agora && entrega <= limite);
    }
  }
  if (testes.length === 0) return true;
  return f.exato ? testes.every(Boolean) : testes.some(Boolean);
}

export default function BalaoFiltro({
  ancora,
  filtro,
  aoMudar,
  aoFechar,
}: {
  ancora: HTMLElement | null;
  filtro: Filtro;
  aoMudar: (f: Filtro) => void;
  aoFechar: () => void;
}) {
  const { quadro, escuro, autor } = useQuadro();
  const eu = quadro.membros.find((m) => m.nome === autor);
  const alternar = <K extends "membros" | "etiquetas" | "datas">(chave: K, valor: Filtro[K][number]) => {
    const atual = filtro[chave] as string[];
    aoMudar({ ...filtro, [chave]: atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor] });
  };
  const linha = (marcado: boolean, aoMudarLinha: () => void, conteudo: React.ReactNode, chave: string) => (
    <div key={chave} className="flex cursor-pointer items-center gap-3 rounded-[3px] px-1 py-1.5 hover:bg-[var(--tq-botao)]">
      <Checkbox marcado={marcado} aoMudar={aoMudarLinha} />
      <span className="flex min-w-0 flex-1 items-center gap-2" onClick={aoMudarLinha}>
        {conteudo}
      </span>
    </div>
  );
  const iconeRedondo = (icone: React.ReactNode, cor: string, fundo: string) => (
    <span className="flex h-6 w-6 items-center justify-center rounded-full" style={{ background: fundo, color: cor }}>
      {icone}
    </span>
  );

  return (
    <Popover ancora={ancora} titulo="Filtro" aoFechar={aoFechar} largura={384}>
      <p className="tq-titulo-secao mb-1">Palavra-chave</p>
      <input
        autoFocus
        value={filtro.texto}
        onChange={(e) => aoMudar({ ...filtro, texto: e.target.value })}
        placeholder="Insira uma palavra-chave…"
        className="tq-input"
      />
      <p className="mt-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
        Pesquisar cartões, membros, etiquetas e mais.
      </p>

      <p className="tq-titulo-secao mt-4 mb-1">Membros</p>
      {linha(filtro.membros.includes(NENHUM), () => alternar("membros", NENHUM), <>{iconeRedondo(<IconeMembro />, "var(--tq-texto-sutil)", "var(--tq-botao)")} Sem membros</>, "nenhum")}
      {eu && linha(filtro.membros.includes(eu.id), () => alternar("membros", eu.id), <><Avatar nome={eu.nome} /> Cartões atribuídos a mim</>, "eu")}
      {quadro.membros
        .filter((m) => m.id !== eu?.id)
        .map((m) =>
          linha(
            filtro.membros.includes(m.id),
            () => alternar("membros", m.id),
            <>
              <Avatar nome={m.nome} /> <span className="truncate">{m.nome}</span>
            </>,
            m.id,
          ),
        )}

      <p className="tq-titulo-secao mt-4 mb-1">Status do cartão</p>
      {linha(filtro.status === "concluido", () => aoMudar({ ...filtro, status: filtro.status === "concluido" ? "" : "concluido" }), "Marcado como concluído", "concluido")}
      {linha(filtro.status === "aberto", () => aoMudar({ ...filtro, status: filtro.status === "aberto" ? "" : "aberto" }), "Não marcado como concluído", "aberto")}

      <p className="tq-titulo-secao mt-4 mb-1">Data de entrega</p>
      {(
        [
          ["sem", "Sem datas", "var(--tq-texto-sutil)", "var(--tq-botao)"],
          ["atrasado", "Em atraso", "#fff", "#c9372c"],
          ["dia", "Para entregar no próximo dia", "#172b4d", "#f5cd47"],
          ["semana", "Para entregar na próxima semana", "var(--tq-texto-sutil)", "var(--tq-botao)"],
          ["mes", "Para entregar no próximo mês", "var(--tq-texto-sutil)", "var(--tq-botao)"],
        ] as const
      ).map(([valor, rotulo, cor, fundo]) =>
        linha(filtro.datas.includes(valor), () => alternar("datas", valor), <>{iconeRedondo(<IconeRelogio />, cor, fundo)} {rotulo}</>, valor),
      )}

      <p className="tq-titulo-secao mt-4 mb-1">Etiquetas</p>
      {linha(
        filtro.etiquetas.includes(NENHUM),
        () => alternar("etiquetas", NENHUM),
        <>{iconeRedondo(<span className="h-2 w-3 rounded-sm border" style={{ borderColor: "currentColor" }} />, "var(--tq-texto-sutil)", "var(--tq-botao)")} Sem etiquetas</>,
        "sem-etiqueta",
      )}
      {quadro.etiquetas.map((e) =>
        linha(
          filtro.etiquetas.includes(e.id),
          () => alternar("etiquetas", e.id),
          <span
            className="block h-8 min-w-0 flex-1 truncate rounded-[3px] px-3 leading-8 font-medium"
            style={{ background: corDaEtiqueta(e.cor, escuro), color: textoDaEtiqueta(e.cor, escuro) }}
          >
            {e.nome}
          </span>,
          e.id,
        ),
      )}

      <hr className="my-3" style={{ borderColor: "var(--tq-borda)" }} />
      <select
        value={filtro.exato ? "exato" : "qualquer"}
        onChange={(e) => aoMudar({ ...filtro, exato: e.target.value === "exato" })}
        className="tq-input"
      >
        <option value="qualquer">Qualquer correspondência</option>
        <option value="exato">Correspondência exata</option>
      </select>
      <p className="mt-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
        {filtro.exato ? "Corresponde a todas as etiquetas, membros e datas selecionados." : "Corresponde a qualquer etiqueta, membro ou data selecionados."}
      </p>
    </Popover>
  );
}
