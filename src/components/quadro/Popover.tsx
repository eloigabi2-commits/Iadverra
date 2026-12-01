"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconeVoltar, IconeX } from "./Icones";

// Balão de opções do Trello: abre embaixo do botão que o chamou, com título, voltar e fechar
export default function Popover({
  ancora,
  titulo,
  aoFechar,
  aoVoltar,
  largura = 304,
  children,
}: {
  ancora: HTMLElement | null;
  titulo: string;
  aoFechar: () => void;
  aoVoltar?: () => void;
  largura?: number;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!ancora || !ref.current) return;
    const r = ancora.getBoundingClientRect();
    const altura = ref.current.offsetHeight;
    const larguraReal = Math.min(largura, window.innerWidth - 16);
    let top = r.bottom + 8;
    if (top + altura > window.innerHeight - 8) top = Math.max(8, Math.min(r.top - altura - 8, window.innerHeight - altura - 8));
    const left = Math.max(8, Math.min(r.left, window.innerWidth - larguraReal - 8));
    setPos({ top, left });
  }, [ancora, largura, titulo]);

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        aoFechar();
      }
    }
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [aoFechar]);

  const raiz = typeof document !== "undefined" ? document.getElementById("tq-portal") : null;
  if (!raiz) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[80]" onMouseDown={aoFechar} />
      <div
        ref={ref}
        role="dialog"
        aria-label={titulo}
        className="tq-aparecer fixed z-[81] flex max-h-[calc(100vh-16px)] flex-col rounded-lg"
        style={{
          top: pos?.top ?? -9999,
          left: pos?.left ?? 0,
          width: `min(${largura}px, calc(100vw - 16px))`,
          background: "var(--tq-popover)",
          boxShadow: "var(--tq-sombra-alta)",
          // opacidade, e não visibility: um campo invisível não recebe o foco automático
          opacity: pos ? 1 : 0,
        }}
      >
        <header
          className="relative flex h-10 shrink-0 items-center justify-center px-10 text-sm font-semibold"
          style={{ color: "var(--tq-texto-sutil)" }}
        >
          {aoVoltar && (
            <button
              type="button"
              onClick={aoVoltar}
              className="absolute left-2 rounded-md p-1.5 hover:bg-[var(--tq-botao-hover)]"
              aria-label="Voltar"
            >
              <IconeVoltar />
            </button>
          )}
          <span className="truncate">{titulo}</span>
          <button
            type="button"
            onClick={aoFechar}
            className="absolute right-2 rounded-md p-1.5 hover:bg-[var(--tq-botao-hover)]"
            aria-label="Fechar"
          >
            <IconeX />
          </button>
        </header>
        <div className="tq-rolagem overflow-y-auto px-3 pb-3">{children}</div>
      </div>
    </>,
    raiz,
  );
}

// Item de menu dentro do balão (lista de ações)
export function ItemMenu({
  icone,
  children,
  aoClicar,
  perigo,
  descricao,
}: {
  icone?: React.ReactNode;
  children: React.ReactNode;
  aoClicar: (el: HTMLButtonElement) => void;
  perigo?: boolean;
  descricao?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => aoClicar(e.currentTarget)}
      className="-mx-3 flex w-[calc(100%+24px)] items-start gap-3 px-3 py-1.5 text-left hover:bg-[var(--tq-botao-hover)]"
      style={{ color: perigo ? "var(--tq-perigo)" : "var(--tq-texto)" }}
    >
      {icone && <span className="mt-0.5 shrink-0">{icone}</span>}
      <span className="min-w-0">
        <span className="block">{children}</span>
        {descricao && (
          <span className="block text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
            {descricao}
          </span>
        )}
      </span>
    </button>
  );
}
