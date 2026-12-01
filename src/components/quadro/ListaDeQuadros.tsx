"use client";

import "./quadro.css";
import { useState } from "react";
import Link from "next/link";
import { excluirQuadro } from "@/app/painel/quadros/actions";
import { fundoDoQuadro } from "@/lib/quadro";
import { IconeEstrela, IconeGrade, IconeLixeira, IconeMembro, IconeQuadro } from "./Icones";
import Popover from "./Popover";
import { usePreferencia, useTemaEscuro } from "./preferencias";
import { BalaoCriarQuadro } from "./QuadroKanban";
import type { QuadroResumo } from "./tipos";

type Resumo = QuadroResumo & { cartoes: number; listas: number };

// Tela "Seus quadros" do Trello: blocos com o fundo de cada quadro e o de criar
export default function ListaDeQuadros({ quadros }: { quadros: Resumo[] }) {
  const [, , escuro] = useTemaEscuro();
  const [criar, setCriar] = useState<HTMLElement | null>(null);
  const [favoritosTxt] = usePreferencia("tq-favoritos-lista", "");
  const favoritos = quadros.filter((q) => favoritosTxt.split(",").includes(q.id));

  return (
    <div className="tq fixed inset-0 z-30 flex flex-col overflow-y-auto" data-escuro={escuro ? "1" : "0"} style={{ background: "var(--tq-pagina)" }}>
      <nav className="flex h-12 shrink-0 items-center gap-2 border-b px-2" style={{ background: "var(--tq-barra)", borderColor: "var(--tq-barra-borda)" }}>
        <Link href="/painel" title="Voltar ao painel" className="rounded-[3px] p-2 hover:bg-[var(--tq-botao-hover)]">
          <IconeGrade tamanho={20} />
        </Link>
        <span className="flex items-center gap-1.5 px-2 py-1 font-bold">
          <span className="flex h-6 w-6 items-center justify-center rounded bg-[#0c66e4] text-white">
            <IconeQuadro />
          </span>
          Quadros
        </span>
        <Link href="/painel/quadros/importar" className="tq-botao ml-auto h-8 min-h-0 py-0">
          Importar do Trello
        </Link>
        <button type="button" onClick={(e) => setCriar(e.currentTarget)} className="tq-botao tq-botao-azul h-8 min-h-0 py-0">
          Criar
        </button>
      </nav>

      <main className="mx-auto w-full max-w-[1000px] px-4 py-10">
        {favoritos.length > 0 && (
          <>
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
              <IconeEstrela /> Quadros favoritos
            </h2>
            <Grade quadros={favoritos} />
          </>
        )}
        <h2 className="mt-8 mb-4 flex items-center gap-2 text-base font-bold first:mt-0">
          <IconeMembro /> Seus quadros
        </h2>
        <Grade quadros={quadros} aoCriar={(el) => setCriar(el)} />
      </main>

      {criar && <BalaoCriarQuadro ancora={criar} aoFechar={() => setCriar(null)} />}
      <div id="tq-portal" />
    </div>
  );
}

function Grade({ quadros, aoCriar }: { quadros: Resumo[]; aoCriar?: (el: HTMLElement) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {quadros.map((q) => (
        <Bloco key={q.id} quadro={q} />
      ))}
      {aoCriar && (
        <li>
          <button
            type="button"
            onClick={(e) => aoCriar(e.currentTarget)}
            className="flex h-24 w-full items-center justify-center rounded-[3px] text-sm hover:bg-[var(--tq-botao-hover)]"
            style={{ background: "var(--tq-botao)", color: "var(--tq-texto)" }}
          >
            Criar novo quadro
          </button>
        </li>
      )}
    </ul>
  );
}

function Bloco({ quadro }: { quadro: Resumo }) {
  const [favoritosTxt, setFavoritos] = usePreferencia("tq-favoritos-lista", "");
  const lista = favoritosTxt.split(",").filter(Boolean);
  const favorito = lista.includes(quadro.id);
  const [excluir, setExcluir] = useState<HTMLElement | null>(null);

  return (
    <li className="group relative">
      <Link
        href={`/painel/quadros/${quadro.id}`}
        className="relative block h-24 overflow-hidden rounded-[3px] p-2 font-bold text-white"
        style={{ background: fundoDoQuadro(quadro.cor) }}
      >
        <span className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/15" />
        <span className="relative line-clamp-2 text-base leading-5 break-words">{quadro.nome}</span>
        <span className="absolute bottom-2 left-2 text-xs font-normal text-white/85">
          {quadro.listas} listas · {quadro.cartoes} cartões
        </span>
      </Link>
      <div className="absolute right-1.5 bottom-1.5 flex gap-1">
        <button
          type="button"
          title="Excluir quadro"
          onClick={(e) => setExcluir(e.currentTarget)}
          className="hidden rounded p-1 text-white group-hover:block hover:bg-black/20"
        >
          <IconeLixeira />
        </button>
        <button
          type="button"
          title={favorito ? "Remover dos favoritos" : "Favoritar quadro"}
          onClick={() => setFavoritos((favorito ? lista.filter((x) => x !== quadro.id) : [...lista, quadro.id]).join(","))}
          className={`rounded p-1 hover:scale-110 ${favorito ? "block text-[#f5cd47]" : "hidden text-white group-hover:block"}`}
        >
          <IconeEstrela cheia={favorito} />
        </button>
      </div>
      {excluir && (
        <Popover ancora={excluir} titulo={`Excluir ${quadro.nome}?`} aoFechar={() => setExcluir(null)}>
          <p className="mb-3">Todas as listas, cartões, anexos e comentários serão excluídos. Não há como desfazer.</p>
          <form action={excluirQuadro}>
            <input type="hidden" name="id" value={quadro.id} />
            <button className="tq-botao tq-botao-perigo w-full justify-center">Excluir</button>
          </form>
        </Popover>
      )}
    </li>
  );
}
