"use client";

import { corDaEtiqueta, corDoAvatar, iniciais, textoDaEtiqueta } from "@/lib/quadro";
import type { EtiquetaDados } from "./tipos";

export function Avatar({ nome, tamanho = 24, className }: { nome: string; tamanho?: number; className?: string }) {
  return (
    <span
      title={nome}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ${className ?? ""}`}
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.42), backgroundColor: corDoAvatar(nome) }}
    >
      {iniciais(nome)}
    </span>
  );
}

// Etiqueta "grande" do verso do cartão e dos balões: retângulo com o nome
export function ChipEtiqueta({ etiqueta, escuro, className }: { etiqueta: EtiquetaDados; escuro: boolean; className?: string }) {
  return (
    <span
      title={etiqueta.nome || undefined}
      className={`inline-flex h-8 min-w-12 max-w-full items-center truncate rounded-[3px] px-3 text-sm font-medium ${className ?? ""}`}
      style={{ backgroundColor: corDaEtiqueta(etiqueta.cor, escuro), color: textoDaEtiqueta(etiqueta.cor, escuro) }}
    >
      {etiqueta.nome}
    </span>
  );
}

// Etiqueta da frente do cartão: barrinha de 40×8 ou, aberta, com o nome
export function BarraEtiqueta({
  etiqueta,
  escuro,
  aberta,
  aoClicar,
}: {
  etiqueta: EtiquetaDados;
  escuro: boolean;
  aberta: boolean;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      title={etiqueta.nome || undefined}
      onClick={(e) => {
        e.stopPropagation();
        aoClicar();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className={`max-w-full truncate rounded text-left transition-all duration-100 hover:brightness-90 ${
        aberta ? "h-4 min-w-14 px-2 text-xs leading-4 font-medium" : "h-2 w-10 min-w-10"
      }`}
      style={{ backgroundColor: corDaEtiqueta(etiqueta.cor, escuro), color: textoDaEtiqueta(etiqueta.cor, escuro) }}
    >
      {aberta ? etiqueta.nome : null}
    </button>
  );
}

export function Checkbox({ marcado, aoMudar, rotulo }: { marcado: boolean; aoMudar: (v: boolean) => void; rotulo?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcado}
      aria-label={rotulo}
      onClick={(e) => {
        e.stopPropagation();
        aoMudar(!marcado);
      }}
      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] border-2"
      style={{
        borderColor: marcado ? "var(--tq-azul)" : "var(--tq-input-borda)",
        backgroundColor: marcado ? "var(--tq-azul)" : "transparent",
      }}
    >
      {marcado && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--tq-azul-texto)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5 9-10" />
        </svg>
      )}
    </button>
  );
}

// Círculo de "concluído" do título do cartão
export function CirculoConcluido({
  concluido,
  tamanho = 16,
  aoMudar,
}: {
  concluido: boolean;
  tamanho?: number;
  aoMudar: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      title={concluido ? "Marcar como não concluído" : "Marcar como concluído"}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        aoMudar(!concluido);
      }}
      className="flex shrink-0 items-center justify-center rounded-full border-2 transition-colors"
      style={{
        width: tamanho,
        height: tamanho,
        borderColor: concluido ? "#22a06b" : "var(--tq-texto-sutil)",
        backgroundColor: concluido ? "#22a06b" : "transparent",
      }}
    >
      {concluido && (
        <svg
          width={tamanho * 0.65}
          height={tamanho * 0.65}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12l5 5 9-10" />
        </svg>
      )}
    </button>
  );
}
