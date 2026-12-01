"use client";

import { useEffect, useState } from "react";
import { atualizarCartao } from "@/app/painel/quadros/actions";
import { BalaoCapa, BalaoCopiar, BalaoDatas, BalaoEtiquetas, BalaoMembros, BalaoMover } from "./Baloes";
import { acharCartao, comCartao, useQuadro } from "./contexto";
import { IconeArquivo, IconeCopiar, IconeEtiqueta, IconeImagem, IconeMembro, IconeMover, IconeQuadro, IconeRelogio } from "./Icones";
import { BarraEtiqueta } from "./Pecas";

type Balao = { tipo: "etiquetas" | "membros" | "capa" | "datas" | "mover" | "copiar"; el: HTMLElement } | null;

// O "lápis" do cartão: edita o título ali mesmo, com os atalhos ao lado (como o editor rápido do Trello)
export default function EditorRapido({ cartaoId, rect, aoFechar }: { cartaoId: string; rect: DOMRect; aoFechar: () => void }) {
  const { quadro, mudar, enviar, escuro, etiquetasAbertas, alternarEtiquetasAbertas, abrirCartao } = useQuadro();
  const cartao = acharCartao(quadro, cartaoId)?.cartao;
  const [titulo, setTitulo] = useState(cartao?.titulo ?? "");
  const [balao, setBalao] = useState<Balao>(null);

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") aoFechar();
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoFechar]);

  if (!cartao) return null;
  const etiquetas = quadro.etiquetas.filter((e) => cartao.etiquetaIds.includes(e.id));
  const largura = Math.max(rect.width, 256);
  const cabeAdireita = rect.left + largura + 8 + 200 < window.innerWidth;
  const top = Math.min(rect.top, window.innerHeight - 360);

  function salvar() {
    const limpo = titulo.trim();
    if (limpo && limpo !== cartao!.titulo) {
      mudar((q) => comCartao(q, cartaoId, (c) => ({ ...c, titulo: limpo })));
      enviar(() => atualizarCartao(cartaoId, { titulo: limpo }));
    }
    aoFechar();
  }

  const botoes: { rotulo: string; icone: React.ReactNode; aoClicar: (el: HTMLElement) => void }[] = [
    { rotulo: "Abrir cartão", icone: <IconeQuadro />, aoClicar: () => (aoFechar(), abrirCartao(cartaoId)) },
    { rotulo: "Editar etiquetas", icone: <IconeEtiqueta />, aoClicar: (el) => setBalao({ tipo: "etiquetas", el }) },
    { rotulo: "Alterar membros", icone: <IconeMembro />, aoClicar: (el) => setBalao({ tipo: "membros", el }) },
    { rotulo: "Alterar capa", icone: <IconeImagem />, aoClicar: (el) => setBalao({ tipo: "capa", el }) },
    { rotulo: "Editar datas", icone: <IconeRelogio />, aoClicar: (el) => setBalao({ tipo: "datas", el }) },
    { rotulo: "Mover", icone: <IconeMover />, aoClicar: (el) => setBalao({ tipo: "mover", el }) },
    { rotulo: "Copiar", icone: <IconeCopiar />, aoClicar: (el) => setBalao({ tipo: "copiar", el }) },
    {
      rotulo: "Arquivar",
      icone: <IconeArquivo />,
      aoClicar: () => {
        mudar((q) => comCartao(q, cartaoId, (c) => ({ ...c, arquivado: true })));
        enviar(() => atualizarCartao(cartaoId, { arquivado: true }));
        aoFechar();
      },
    },
  ];

  const fechaBalao = () => setBalao(null);

  return (
    <div className="fixed inset-0 z-40" style={{ background: "#000000a3" }} onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="absolute" style={{ top, left: Math.min(rect.left, window.innerWidth - largura - 8), width: largura }}>
        <div className="rounded-lg px-3 pt-2 pb-1" style={{ background: "var(--tq-cartao)", boxShadow: "var(--tq-sombra)" }}>
          {etiquetas.length > 0 && (
            <div className="mb-1 flex flex-wrap gap-1">
              {etiquetas.map((e) => (
                <BarraEtiqueta key={e.id} etiqueta={e} escuro={escuro} aberta={etiquetasAbertas} aoClicar={alternarEtiquetasAbertas} />
              ))}
            </div>
          )}
          <textarea
            autoFocus
            value={titulo}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setTitulo(e.target.value.replace(/\n/g, ""))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                salvar();
              }
            }}
            rows={4}
            className="w-full resize-none bg-transparent outline-none"
            style={{ color: "var(--tq-texto)" }}
          />
        </div>
        <button type="button" onClick={salvar} className="tq-botao tq-botao-azul mt-2">
          Salvar
        </button>

        <div
          className="absolute top-0 flex w-max flex-col items-start gap-1"
          style={cabeAdireita ? { left: largura + 8 } : { right: largura + 8 }}
        >
          {botoes.map((b) => (
            <button
              key={b.rotulo}
              type="button"
              onClick={(e) => b.aoClicar(e.currentTarget)}
              className="flex items-center gap-2 rounded-[3px] px-3 py-1.5 text-sm font-medium transition-transform hover:translate-x-1"
              style={{ background: escuro ? "#1f1f21e6" : "#000000b3", color: "#e2e4e9" }}
            >
              {b.icone}
              {b.rotulo}
            </button>
          ))}
        </div>
      </div>

      {balao?.tipo === "etiquetas" && <BalaoEtiquetas ancora={balao.el} aoFechar={fechaBalao} cartaoId={cartaoId} />}
      {balao?.tipo === "membros" && <BalaoMembros ancora={balao.el} aoFechar={fechaBalao} cartaoId={cartaoId} />}
      {balao?.tipo === "capa" && <BalaoCapa ancora={balao.el} aoFechar={fechaBalao} cartaoId={cartaoId} />}
      {balao?.tipo === "datas" && <BalaoDatas ancora={balao.el} aoFechar={fechaBalao} cartaoId={cartaoId} />}
      {balao?.tipo === "mover" && (
        <BalaoMover
          ancora={balao.el}
          aoFechar={() => {
            fechaBalao();
            aoFechar();
          }}
          cartaoId={cartaoId}
        />
      )}
      {balao?.tipo === "copiar" && (
        <BalaoCopiar
          ancora={balao.el}
          aoFechar={() => {
            fechaBalao();
            aoFechar();
          }}
          cartaoId={cartaoId}
        />
      )}
    </div>
  );
}
