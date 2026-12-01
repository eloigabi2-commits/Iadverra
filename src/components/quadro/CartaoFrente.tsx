"use client";

import { memo } from "react";
import { atualizarCartao } from "@/app/painel/quadros/actions";
import { corDaEtiqueta, dataCurta, situacaoDaEntrega } from "@/lib/quadro";
import { comCartao, useQuadro } from "./contexto";
import { IconeAnexo, IconeChecklist, IconeComentario, IconeDescricao, IconeLapis, IconeRelogio } from "./Icones";
import { Avatar, BarraEtiqueta, CirculoConcluido } from "./Pecas";
import type { CartaoDados, EtiquetaDados, MembroDados } from "./tipos";

type Props = {
  cartao: CartaoDados;
  etiquetas: EtiquetaDados[];
  membros: MembroDados[];
  aoPressionar?: (e: React.PointerEvent<HTMLElement>, cartao: CartaoDados) => void;
  aoEditarRapido?: (el: HTMLElement, cartao: CartaoDados) => void;
  fantasma?: boolean;
};

// Cores do selo de data na frente do cartão (iguais nos dois temas, como no Trello)
const SELO = {
  concluido: { bg: "#1f845a", tx: "#ffffff" },
  atrasado: { bg: "#c9372c", tx: "#ffffff" },
  hoje: { bg: "#f5cd47", tx: "#172b4d" },
};

function CartaoFrente({ cartao, etiquetas, membros, aoPressionar, aoEditarRapido, fantasma }: Props) {
  const { escuro, etiquetasAbertas, alternarEtiquetasAbertas, abrirCartao, mudar, enviar } = useQuadro();
  const capa = cartao.capaImagem ? cartao.capaAnexoId : null;
  const cheia = cartao.capaCheia && (!!capa || !!cartao.capaCor);
  const entrega = cartao.entrega ? new Date(cartao.entrega) : null;
  const inicio = cartao.inicio ? new Date(cartao.inicio) : null;
  const situacao = situacaoDaEntrega(entrega, cartao.concluido);
  const temporario = cartao.id.startsWith("novo-");

  function marcarConcluido(v: boolean) {
    mudar((q) => comCartao(q, cartao.id, (c) => ({ ...c, concluido: v })));
    enviar(() => atualizarCartao(cartao.id, { concluido: v }));
  }

  const lapis = aoEditarRapido && !temporario && (
    <button
      type="button"
      aria-label="Editar cartão"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        aoEditarRapido(e.currentTarget.closest("[data-cartao-id]") as HTMLElement, cartao);
      }}
      className="absolute top-1 right-1 z-10 hidden h-8 w-8 items-center justify-center rounded-full group-hover:flex"
      style={{ background: "var(--tq-cartao)", color: "var(--tq-texto)" }}
    >
      <IconeLapis />
    </button>
  );

  const corpo = cheia ? (
    capa ? (
      <div
        className="relative flex min-h-[120px] items-end rounded-lg bg-cover bg-center"
        style={{ backgroundImage: `url("${`/api/painel/anexos/${capa}`}")` }}
      >
        <div className="w-full rounded-b-lg bg-gradient-to-t from-black/70 to-transparent px-3 pt-8 pb-2">
          <p className="text-base font-semibold break-words text-white">{cartao.titulo}</p>
        </div>
      </div>
    ) : (
      <div className="rounded-lg px-3 py-2" style={{ background: corDaEtiqueta(cartao.capaCor!, escuro) }}>
        <p className="text-base font-semibold break-words" style={{ color: escuro ? "#1d2125" : "#172b4d" }}>
          {cartao.titulo}
        </p>
      </div>
    )
  ) : (
    <>
      {capa ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/painel/anexos/${capa}`}
          alt=""
          loading="lazy"
          draggable={false}
          className="block max-h-[260px] min-h-[60px] w-full rounded-t-lg object-cover"
          style={{ background: "var(--tq-botao-forte)" }}
        />
      ) : cartao.capaCor ? (
        <div className="h-9 rounded-t-lg" style={{ background: corDaEtiqueta(cartao.capaCor, escuro) }} />
      ) : null}
      <div className="px-3 pt-2 pb-1">
        {etiquetas.length > 0 && (
          <div className="mb-1 flex flex-wrap gap-1">
            {etiquetas.map((e) => (
              <BarraEtiqueta key={e.id} etiqueta={e} escuro={escuro} aberta={etiquetasAbertas} aoClicar={alternarEtiquetasAbertas} />
            ))}
          </div>
        )}
        <div className="flex items-start">
          <span
            className={`mt-0.5 shrink-0 overflow-hidden transition-all duration-150 ${
              cartao.concluido ? "mr-1.5 w-4 opacity-100" : "w-0 opacity-0 group-hover:mr-1.5 group-hover:w-4 group-hover:opacity-100"
            }`}
          >
            {!temporario && <CirculoConcluido concluido={cartao.concluido} aoMudar={marcarConcluido} />}
          </span>
          <p className="min-w-0 flex-1 pr-6 break-words" style={{ color: "var(--tq-texto)" }}>
            {cartao.titulo}
          </p>
        </div>
        {(entrega || inicio || cartao.temDescricao || cartao.comentarios > 0 || cartao.anexos > 0 || cartao.itens > 0 || membros.length > 0) && (
          <div className="flex flex-wrap items-center gap-x-1 pt-0.5 pb-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
            {(entrega || inicio) && (
              <button
                type="button"
                title={situacao === "concluido" ? "Este cartão está concluído." : situacao === "atrasado" ? "Este cartão está atrasado." : "Data de entrega"}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (entrega) marcarConcluido(!cartao.concluido);
                }}
                className="flex h-6 items-center gap-1 rounded-[3px] px-1"
                style={situacao ? { background: SELO[situacao].bg, color: SELO[situacao].tx } : undefined}
              >
                <IconeRelogio />
                {inicio && entrega
                  ? `${dataCurta(inicio)} - ${dataCurta(entrega)}`
                  : entrega
                    ? dataCurta(entrega)
                    : `Começou: ${dataCurta(inicio!)}`}
              </button>
            )}
            {cartao.temDescricao && (
              <span className="flex h-6 items-center px-1" title="Este cartão tem uma descrição.">
                <IconeDescricao />
              </span>
            )}
            {cartao.comentarios > 0 && (
              <span className="flex h-6 items-center gap-1 px-1" title="Comentários">
                <IconeComentario />
                {cartao.comentarios}
              </span>
            )}
            {cartao.anexos > 0 && (
              <span className="flex h-6 items-center gap-1 px-1" title="Anexos">
                <IconeAnexo />
                {cartao.anexos}
              </span>
            )}
            {cartao.itens > 0 && (
              <span
                className="flex h-6 items-center gap-1 rounded-[3px] px-1"
                title="Itens da checklist"
                style={cartao.itensFeitos === cartao.itens ? { background: SELO.concluido.bg, color: SELO.concluido.tx } : undefined}
              >
                <IconeChecklist />
                {cartao.itensFeitos}/{cartao.itens}
              </span>
            )}
            {membros.length > 0 && (
              <span className="ml-auto flex -space-x-1 py-0.5">
                {membros.map((m) => (
                  <Avatar key={m.id} nome={m.nome} tamanho={24} className="ring-2 ring-[var(--tq-cartao)]" />
                ))}
              </span>
            )}
          </div>
        )}
      </div>
    </>
  );

  return (
    <div
      data-cartao-id={cartao.id}
      role="button"
      tabIndex={0}
      aria-label={cartao.titulo}
      onPointerDown={(e) => aoPressionar?.(e, cartao)}
      onClick={() => !temporario && abrirCartao(cartao.id)}
      onKeyDown={(e) => e.key === "Enter" && !temporario && abrirCartao(cartao.id)}
      className={`group relative cursor-pointer rounded-lg outline-none select-none hover:outline-2 hover:outline-[var(--tq-foco)] focus-visible:outline-2 focus-visible:outline-[var(--tq-foco)] ${
        temporario ? "opacity-70" : ""
      }`}
      style={{
        background: "var(--tq-cartao)",
        boxShadow: fantasma ? "var(--tq-sombra-alta)" : "var(--tq-sombra)",
        touchAction: "manipulation",
      }}
    >
      {lapis}
      {corpo}
    </div>
  );
}

export default memo(CartaoFrente);
