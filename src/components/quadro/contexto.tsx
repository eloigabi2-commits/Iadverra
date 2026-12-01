"use client";

import { createContext, useContext } from "react";
import type { CartaoDados, ListaDados, QuadroDados, QuadroResumo } from "./tipos";

export type QuadroCtx = {
  quadro: QuadroDados;
  // muda a cópia local na hora; a action manda a versão do servidor logo depois
  mudar: (f: (q: QuadroDados) => QuadroDados) => void;
  enviar: (acao: () => Promise<unknown>) => void;
  escuro: boolean;
  autor: string;
  quadros: QuadroResumo[];
  etiquetasAbertas: boolean;
  alternarEtiquetasAbertas: () => void;
  abrirCartao: (id: string | null) => void;
  // "Itens arquivados" só carrega quando o menu abre
  arquivadosCarregados: boolean;
  carregarArquivados: () => Promise<void>;
};

export const Contexto = createContext<QuadroCtx | null>(null);

export function useQuadro(): QuadroCtx {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useQuadro fora do quadro");
  return ctx;
}

export function acharCartao(quadro: QuadroDados, id: string): { cartao: CartaoDados; lista: ListaDados } | null {
  for (const lista of quadro.listas) {
    const cartao = lista.cartoes.find((c) => c.id === id);
    if (cartao) return { cartao, lista };
  }
  return null;
}

export function comCartao(quadro: QuadroDados, id: string, f: (c: CartaoDados) => CartaoDados): QuadroDados {
  return {
    ...quadro,
    listas: quadro.listas.map((l) =>
      l.cartoes.some((c) => c.id === id) ? { ...l, cartoes: l.cartoes.map((c) => (c.id === id ? f(c) : c)) } : l,
    ),
  };
}

export function comLista(quadro: QuadroDados, id: string, f: (l: ListaDados) => ListaDados): QuadroDados {
  return { ...quadro, listas: quadro.listas.map((l) => (l.id === id ? f(l) : l)) };
}
