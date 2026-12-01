"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  alternarEtiqueta,
  alternarMembro,
  anexarLink,
  atualizarCartao,
  checklistsDoQuadro,
  copiarCartao,
  criarChecklist,
  criarEtiqueta,
  criarMembro,
  editarEtiqueta,
  excluirEtiqueta,
  lerDetalhes,
  listasDoQuadro,
  moverCartao,
} from "@/app/painel/quadros/actions";
import { CORES_CAPA, GRADE_ETIQUETAS, MESES, corDaEtiqueta, nomeDaCor, posEntre, textoDaEtiqueta } from "@/lib/quadro";
import { acharCartao, comCartao, useQuadro } from "./contexto";
import { IconeLapis } from "./Icones";
import { Avatar, Checkbox } from "./Pecas";
import Popover from "./Popover";
import type { AnexoDados } from "./tipos";
import { deCampos, ehImagem, enviarArquivos, moverLocal, paraCampos, urlDoAnexo } from "./util";

type Base = { ancora: HTMLElement | null; aoFechar: () => void; aoVoltar?: () => void };

// ---------- Etiquetas ----------

export function BalaoEtiquetas({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId?: string }) {
  const { quadro, mudar, enviar, escuro } = useQuadro();
  const [modo, setModo] = useState<{ tipo: "lista" } | { tipo: "criar" } | { tipo: "editar"; id: string }>({ tipo: "lista" });
  const [busca, setBusca] = useState("");
  const cartao = cartaoId ? acharCartao(quadro, cartaoId)?.cartao : undefined;
  const visiveis = quadro.etiquetas.filter((e) => e.nome.toLowerCase().includes(busca.trim().toLowerCase()) || nomeDaCor(e.cor).includes(busca.trim().toLowerCase()));

  if (modo.tipo !== "lista") {
    const etiqueta = modo.tipo === "editar" ? quadro.etiquetas.find((e) => e.id === modo.id) : undefined;
    return (
      <EditorEtiqueta
        ancora={ancora}
        aoFechar={aoFechar}
        aoVoltar={() => setModo({ tipo: "lista" })}
        inicial={etiqueta ? { nome: etiqueta.nome, cor: etiqueta.cor } : { nome: busca, cor: "green" }}
        editando={!!etiqueta}
        aoSalvar={(nome, cor) => {
          if (etiqueta) {
            mudar((q) => ({ ...q, etiquetas: q.etiquetas.map((e) => (e.id === etiqueta.id ? { ...e, nome, cor } : e)) }));
            enviar(() => editarEtiqueta(etiqueta.id, nome, cor));
          } else {
            enviar(() => criarEtiqueta(quadro.id, nome, cor, cartaoId));
          }
          setModo({ tipo: "lista" });
        }}
        aoExcluir={
          etiqueta
            ? () => {
                mudar((q) => ({
                  ...q,
                  etiquetas: q.etiquetas.filter((e) => e.id !== etiqueta.id),
                  listas: q.listas.map((l) => ({
                    ...l,
                    cartoes: l.cartoes.map((c) => ({ ...c, etiquetaIds: c.etiquetaIds.filter((x) => x !== etiqueta.id) })),
                  })),
                }));
                enviar(() => excluirEtiqueta(etiqueta.id));
                setModo({ tipo: "lista" });
              }
            : undefined
        }
      />
    );
  }

  return (
    <Popover ancora={ancora} titulo="Etiquetas" aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar etiquetas…" className="tq-input" />
      <p className="tq-titulo-secao mt-4 mb-2">Etiquetas</p>
      <ul className="grid gap-1">
        {visiveis.map((e) => {
          const marcada = !!cartao?.etiquetaIds.includes(e.id);
          const alternar = () => {
            if (!cartao) return;
            mudar((q) =>
              comCartao(q, cartao.id, (c) => ({
                ...c,
                etiquetaIds: marcada ? c.etiquetaIds.filter((x) => x !== e.id) : [...c.etiquetaIds, e.id],
              })),
            );
            enviar(() => alternarEtiqueta(cartao.id, e.id, !marcada));
          };
          return (
            <li key={e.id} className="flex items-center gap-1">
              {cartao && (
                <span className="px-1.5">
                  <Checkbox marcado={marcada} aoMudar={alternar} rotulo={e.nome || nomeDaCor(e.cor)} />
                </span>
              )}
              <button
                type="button"
                onClick={alternar}
                title={`Cor: ${nomeDaCor(e.cor)}, título: "${e.nome}"`}
                className="h-8 min-w-0 flex-1 truncate rounded-[3px] px-3 text-left text-sm font-medium hover:brightness-95"
                style={{ backgroundColor: corDaEtiqueta(e.cor, escuro), color: textoDaEtiqueta(e.cor, escuro) }}
              >
                {e.nome}
              </button>
              <button
                type="button"
                onClick={() => setModo({ tipo: "editar", id: e.id })}
                className="rounded-[3px] p-2 hover:bg-[var(--tq-botao-hover)]"
                aria-label="Editar etiqueta"
              >
                <IconeLapis />
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => setModo({ tipo: "criar" })} className="tq-botao mt-3 w-full justify-center">
        Criar uma nova etiqueta
      </button>
    </Popover>
  );
}

function EditorEtiqueta({
  ancora,
  aoFechar,
  aoVoltar,
  inicial,
  editando,
  aoSalvar,
  aoExcluir,
}: Base & {
  inicial: { nome: string; cor: string | null };
  editando: boolean;
  aoSalvar: (nome: string, cor: string) => void;
  aoExcluir?: () => void;
}) {
  const { escuro } = useQuadro();
  const [nome, setNome] = useState(inicial.nome);
  const [cor, setCor] = useState(inicial.cor ?? "green");
  const [confirmando, setConfirmando] = useState(false);

  if (confirmando && aoExcluir) {
    return (
      <Popover ancora={ancora} titulo="Excluir etiqueta" aoFechar={aoFechar} aoVoltar={() => setConfirmando(false)}>
        <p className="mb-3">Isso vai remover a etiqueta de todos os cartões. Não há como desfazer.</p>
        <button type="button" onClick={aoExcluir} className="tq-botao tq-botao-perigo w-full justify-center">
          Excluir
        </button>
      </Popover>
    );
  }

  return (
    <Popover ancora={ancora} titulo={editando ? "Editar etiqueta" : "Criar etiqueta"} aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <div className="-mx-3 mb-3 flex items-center justify-center px-8 py-8" style={{ background: "var(--tq-modal-lado)" }}>
        <span
          className="flex h-8 w-full items-center truncate rounded-[3px] px-3 font-medium"
          style={{ backgroundColor: corDaEtiqueta(cor, escuro), color: textoDaEtiqueta(cor, escuro) }}
        >
          {nome}
        </span>
      </div>
      <label className="tq-titulo-secao">Título</label>
      <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} className="tq-input mt-1" />
      <p className="tq-titulo-secao mt-3 mb-1">Selecionar uma cor</p>
      <div className="grid grid-cols-5 gap-1">
        {GRADE_ETIQUETAS.map((c) => (
          <button
            key={c}
            type="button"
            title={nomeDaCor(c)}
            onClick={() => setCor(c)}
            className="h-8 rounded-[3px]"
            style={{
              backgroundColor: corDaEtiqueta(c, escuro),
              outline: cor === c ? "2px solid var(--tq-foco)" : undefined,
              outlineOffset: 1,
            }}
          />
        ))}
      </div>
      <div className="mt-4 flex justify-between border-t pt-3" style={{ borderColor: "var(--tq-borda)" }}>
        <button type="button" onClick={() => aoSalvar(nome.trim(), cor)} className="tq-botao tq-botao-azul">
          {editando ? "Salvar" : "Criar"}
        </button>
        {aoExcluir && (
          <button type="button" onClick={() => setConfirmando(true)} className="tq-botao tq-botao-perigo">
            Excluir
          </button>
        )}
      </div>
    </Popover>
  );
}

// ---------- Membros ----------

export function BalaoMembros({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId: string }) {
  const { quadro, mudar, enviar } = useQuadro();
  const [busca, setBusca] = useState("");
  const cartao = acharCartao(quadro, cartaoId)?.cartao;
  const termo = busca.trim().toLowerCase();
  const visiveis = quadro.membros.filter((m) => m.nome.toLowerCase().includes(termo));
  const doCartao = visiveis.filter((m) => cartao?.membroIds.includes(m.id));
  const doQuadro = visiveis.filter((m) => !cartao?.membroIds.includes(m.id));
  if (!cartao) return null;

  function alternar(id: string, marcar: boolean) {
    mudar((q) =>
      comCartao(q, cartaoId, (c) => ({ ...c, membroIds: marcar ? [...c.membroIds, id] : c.membroIds.filter((x) => x !== id) })),
    );
    enviar(() => alternarMembro(cartaoId, id, marcar));
  }

  const linha = (m: { id: string; nome: string }, marcado: boolean) => (
    <li key={m.id}>
      <button
        type="button"
        onClick={() => alternar(m.id, !marcado)}
        className="-mx-3 flex w-[calc(100%+24px)] items-center gap-2 px-3 py-1 text-left hover:bg-[var(--tq-botao-hover)]"
      >
        <Avatar nome={m.nome} tamanho={32} />
        <span className="flex-1 truncate">{m.nome}</span>
        {marcado && <span className="text-lg leading-none">×</span>}
      </button>
    </li>
  );

  return (
    <Popover ancora={ancora} titulo="Membros" aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar membros" className="tq-input" />
      {doCartao.length > 0 && (
        <>
          <p className="tq-titulo-secao mt-4 mb-1">Membros do cartão</p>
          <ul>{doCartao.map((m) => linha(m, true))}</ul>
        </>
      )}
      <p className="tq-titulo-secao mt-4 mb-1">Membros do quadro</p>
      <ul>{doQuadro.map((m) => linha(m, false))}</ul>
      {termo && !quadro.membros.some((m) => m.nome.toLowerCase() === termo) && (
        <button
          type="button"
          onClick={() => {
            enviar(() => criarMembro(quadro.id, busca.trim(), cartaoId));
            setBusca("");
          }}
          className="tq-botao mt-3 w-full justify-center"
        >
          Adicionar “{busca.trim()}” ao quadro
        </button>
      )}
    </Popover>
  );
}

// ---------- Datas ----------

export function BalaoDatas({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId: string }) {
  const { quadro, mudar, enviar } = useQuadro();
  const cartao = acharCartao(quadro, cartaoId)?.cartao;
  const ini = paraCampos(cartao?.inicio ?? null);
  const ent = paraCampos(cartao?.entrega ?? null);
  const [usarInicio, setUsarInicio] = useState(!!cartao?.inicio);
  const [usarEntrega, setUsarEntrega] = useState(!!cartao?.entrega || !cartao?.inicio);
  // sem data ainda: o Trello sugere amanhã, no mesmo horário
  const [inicio, setInicio] = useState(() => ini.data || paraCampos(new Date().toISOString()).data);
  const [entrega, setEntrega] = useState(() => ent.data || paraCampos(new Date(Date.now() + 24 * 3600 * 1000).toISOString()).data);
  const [hora, setHora] = useState(() => ent.hora || paraCampos(new Date().toISOString()).hora);
  const [mes, setMes] = useState(() => {
    const base = deCampos(ent.data || ini.data, "12:00") ?? new Date();
    return { ano: base.getFullYear(), mes: base.getMonth() };
  });
  if (!cartao) return null;

  const dInicio = usarInicio ? deCampos(inicio, "00:00") : null;
  const dEntrega = usarEntrega ? deCampos(entrega, hora) : null;

  function escolherDia(d: Date) {
    const texto = paraCampos(d.toISOString()).data;
    if (usarEntrega) setEntrega(texto);
    else if (usarInicio) setInicio(texto);
    else {
      setUsarEntrega(true);
      setEntrega(texto);
    }
  }

  function salvar(i: Date | null, e: Date | null) {
    mudar((q) => comCartao(q, cartaoId, (c) => ({ ...c, inicio: i?.toISOString() ?? null, entrega: e?.toISOString() ?? null })));
    enviar(() => atualizarCartao(cartaoId, { inicio: i?.toISOString() ?? null, entrega: e?.toISOString() ?? null }));
    aoFechar();
  }

  const primeiro = new Date(mes.ano, mes.mes, 1);
  const inicioGrade = new Date(mes.ano, mes.mes, 1 - primeiro.getDay());
  const dias = Array.from({ length: 42 }, (_, i) => new Date(inicioGrade.getFullYear(), inicioGrade.getMonth(), inicioGrade.getDate() + i));
  const mesmoDia = (a: Date | null, b: Date) => !!a && a.toDateString() === b.toDateString();
  const hoje = new Date();
  const navegar = (delta: number) => setMes((m) => {
    const d = new Date(m.ano, m.mes + delta, 1);
    return { ano: d.getFullYear(), mes: d.getMonth() };
  });

  return (
    <Popover ancora={ancora} titulo="Datas" aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <div className="mb-2 flex items-center justify-between">
        <span className="flex">
          <button type="button" className="rounded px-2 py-1 hover:bg-[var(--tq-botao-hover)]" onClick={() => navegar(-12)} aria-label="Ano anterior">
            «
          </button>
          <button type="button" className="rounded px-2 py-1 hover:bg-[var(--tq-botao-hover)]" onClick={() => navegar(-1)} aria-label="Mês anterior">
            ‹
          </button>
        </span>
        <span className="font-semibold capitalize">
          {MESES[mes.mes]} {mes.ano}
        </span>
        <span className="flex">
          <button type="button" className="rounded px-2 py-1 hover:bg-[var(--tq-botao-hover)]" onClick={() => navegar(1)} aria-label="Próximo mês">
            ›
          </button>
          <button type="button" className="rounded px-2 py-1 hover:bg-[var(--tq-botao-hover)]" onClick={() => navegar(12)} aria-label="Próximo ano">
            »
          </button>
        </span>
      </div>
      <div className="grid grid-cols-7 text-center text-xs font-semibold" style={{ color: "var(--tq-texto-sutil)" }}>
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {dias.map((d) => {
          const noMes = d.getMonth() === mes.mes;
          const escolhido = mesmoDia(dEntrega, d) || mesmoDia(dInicio, d);
          const noIntervalo = dInicio && dEntrega && d > dInicio && d < dEntrega;
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => escolherDia(d)}
              className="h-8 rounded-[3px] text-sm hover:bg-[var(--tq-botao-hover)]"
              style={{
                color: escolhido ? "var(--tq-azul-texto)" : noMes ? "var(--tq-texto)" : "var(--tq-texto-fraco)",
                background: escolhido ? "var(--tq-azul)" : noIntervalo ? "var(--tq-selecionado)" : undefined,
                fontWeight: mesmoDia(hoje, d) ? 700 : undefined,
                textDecoration: mesmoDia(hoje, d) && !escolhido ? "underline" : undefined,
              }}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>

      <p className="tq-titulo-secao mt-3 mb-1">Data de início</p>
      <div className="flex items-center gap-2">
        <Checkbox marcado={usarInicio} aoMudar={setUsarInicio} rotulo="Usar data de início" />
        <input
          value={usarInicio ? inicio : ""}
          disabled={!usarInicio}
          placeholder="D/M/AAAA"
          onChange={(e) => setInicio(e.target.value)}
          className="tq-input w-28"
        />
      </div>
      <p className="tq-titulo-secao mt-3 mb-1">Data de entrega</p>
      <div className="flex items-center gap-2">
        <Checkbox marcado={usarEntrega} aoMudar={setUsarEntrega} rotulo="Usar data de entrega" />
        <input
          value={usarEntrega ? entrega : ""}
          disabled={!usarEntrega}
          placeholder="D/M/AAAA"
          onChange={(e) => setEntrega(e.target.value)}
          className="tq-input w-28"
        />
        <input
          value={usarEntrega ? hora : ""}
          disabled={!usarEntrega}
          placeholder="h:mm"
          onChange={(e) => setHora(e.target.value)}
          className="tq-input w-20"
        />
      </div>
      <button type="button" onClick={() => salvar(dInicio, dEntrega)} className="tq-botao tq-botao-azul mt-4 w-full justify-center">
        Salvar
      </button>
      <button type="button" onClick={() => salvar(null, null)} className="tq-botao mt-2 w-full justify-center">
        Remover
      </button>
    </Popover>
  );
}

// ---------- Checklist ----------

export function BalaoChecklist({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId: string }) {
  const { quadro, enviar } = useQuadro();
  const [nome, setNome] = useState("Checklist");
  const [copiarDe, setCopiarDe] = useState("");
  const [outras, setOutras] = useState<{ id: string; nome: string; cartao: string }[]>([]);
  useEffect(() => {
    let vivo = true;
    checklistsDoQuadro(quadro.id).then((k) => vivo && setOutras(k));
    return () => {
      vivo = false;
    };
  }, [quadro.id]);
  return (
    <Popover ancora={ancora} titulo="Adicionar checklist" aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar(() => criarChecklist(cartaoId, nome, copiarDe || undefined));
          aoFechar();
        }}
      >
        <label className="tq-titulo-secao">Título</label>
        <input autoFocus value={nome} onFocus={(e) => e.target.select()} onChange={(e) => setNome(e.target.value)} className="tq-input mt-1" />
        {outras.length > 0 && (
          <>
            <label className="tq-titulo-secao mt-3 block">Copiar itens de…</label>
            <select value={copiarDe} onChange={(e) => setCopiarDe(e.target.value)} className="tq-input mt-1">
              <option value="">(nenhum)</option>
              {outras.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nome} — {k.cartao}
                </option>
              ))}
            </select>
          </>
        )}
        <button className="tq-botao tq-botao-azul mt-3">Adicionar</button>
      </form>
    </Popover>
  );
}

// ---------- Mover e copiar ----------

type ListaDestino = { id: string; nome: string; cartoes: { id: string; pos: number }[] };

function useDestino(cartaoId: string) {
  const { quadro } = useQuadro();
  const achado = acharCartao(quadro, cartaoId);
  const [quadroId, setQuadroId] = useState(quadro.id);
  const [remotas, setRemotas] = useState<ListaDestino[] | null>(null);
  const locais: ListaDestino[] = quadro.listas
    .filter((l) => !l.arquivada)
    .map((l) => ({ id: l.id, nome: l.nome, cartoes: l.cartoes.filter((c) => !c.arquivado).map((c) => ({ id: c.id, pos: c.pos })) }));
  const listas = quadroId === quadro.id ? locais : remotas ?? [];
  const [listaId, setListaId] = useState(achado?.lista.id ?? locais[0]?.id ?? "");
  const lista = listas.find((l) => l.id === listaId) ?? listas[0];
  const atual = lista?.cartoes.findIndex((c) => c.id === cartaoId) ?? -1;
  const [indice, setIndice] = useState(Math.max(0, atual));

  useEffect(() => {
    if (quadroId === quadro.id) return;
    let vivo = true;
    listasDoQuadro(quadroId).then((ls) => {
      if (!vivo) return;
      setRemotas(ls);
      setListaId(ls[0]?.id ?? "");
      setIndice(0);
    });
    return () => {
      vivo = false;
    };
  }, [quadroId, quadro.id]);

  return { quadroId, setQuadroId, listas, lista, setListaId, indice, setIndice, atual, carregando: quadroId !== quadro.id && !remotas };
}

function SeletorDestino({ destino, cartaoId }: { destino: ReturnType<typeof useDestino>; cartaoId: string | null }) {
  const { quadros } = useQuadro();
  // posições possíveis: os outros cartões da lista mais uma (no fim)
  const total = (destino.lista?.cartoes.filter((c) => c.id !== cartaoId).length ?? 0) + 1;
  return (
    <div className="grid gap-2">
      <label className="rounded-[3px] px-2 py-1" style={{ background: "var(--tq-botao)" }}>
        <span className="tq-titulo-secao block">Quadro</span>
        <select
          value={destino.quadroId}
          onChange={(e) => destino.setQuadroId(e.target.value)}
          className="w-full bg-transparent outline-none"
          style={{ color: "var(--tq-texto)" }}
        >
          {quadros.map((q) => (
            <option key={q.id} value={q.id} style={{ background: "var(--tq-popover)" }}>
              {q.nome}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-[1fr_96px] gap-2">
        <label className="rounded-[3px] px-2 py-1" style={{ background: "var(--tq-botao)" }}>
          <span className="tq-titulo-secao block">Lista</span>
          <select
            value={destino.lista?.id ?? ""}
            disabled={destino.carregando}
            onChange={(e) => {
              destino.setListaId(e.target.value);
              destino.setIndice(0);
            }}
            className="w-full bg-transparent outline-none"
            style={{ color: "var(--tq-texto)" }}
          >
            {destino.listas.map((l) => (
              <option key={l.id} value={l.id} style={{ background: "var(--tq-popover)" }}>
                {l.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="rounded-[3px] px-2 py-1" style={{ background: "var(--tq-botao)" }}>
          <span className="tq-titulo-secao block">Posição</span>
          <select
            value={destino.indice}
            onChange={(e) => destino.setIndice(Number(e.target.value))}
            className="w-full bg-transparent outline-none"
            style={{ color: "var(--tq-texto)" }}
          >
            {Array.from({ length: Math.max(1, total) }, (_, i) => (
              <option key={i} value={i} style={{ background: "var(--tq-popover)" }}>
                {i + 1}
                {i === destino.atual ? " (atual)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

export function BalaoMover({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId: string }) {
  const { quadro, mudar, enviar } = useQuadro();
  const destino = useDestino(cartaoId);
  const router = useRouter();
  return (
    <Popover ancora={ancora} titulo="Mover cartão" aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <p className="tq-titulo-secao mb-2">Selecione o destino</p>
      <SeletorDestino destino={destino} cartaoId={cartaoId} />
      <button
        type="button"
        disabled={!destino.lista}
        onClick={() => {
          const lista = destino.lista;
          if (!lista) return;
          const outros = lista.cartoes.filter((c) => c.id !== cartaoId);
          const i = Math.min(destino.indice, outros.length);
          if (destino.quadroId === quadro.id) {
            const r = moverLocal(quadro, cartaoId, lista.id, outros[i]?.id ?? null);
            if (r) {
              mudar(() => r.quadro);
              enviar(() => moverCartao(cartaoId, lista.id, r.pos));
            }
          } else {
            const pos = posEntre(outros[i - 1]?.pos ?? null, outros[i]?.pos ?? null);
            mudar((q) => ({ ...q, listas: q.listas.map((l) => ({ ...l, cartoes: l.cartoes.filter((c) => c.id !== cartaoId) })) }));
            enviar(async () => {
              await moverCartao(cartaoId, lista.id, pos);
              router.refresh();
            });
          }
          aoFechar();
        }}
        className="tq-botao tq-botao-azul mt-4"
      >
        Mover
      </button>
    </Popover>
  );
}

export function BalaoCopiar({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId: string }) {
  const { quadro, enviar } = useQuadro();
  const cartao = acharCartao(quadro, cartaoId)?.cartao;
  const destino = useDestino(cartaoId);
  const [titulo, setTitulo] = useState(cartao?.titulo ?? "");
  const [manter, setManter] = useState({ checklists: true, etiquetas: true, membros: true, anexos: true });
  if (!cartao) return null;
  const opcoes = [
    { chave: "checklists" as const, rotulo: `Checklists (${cartao.itens} itens)`, mostrar: cartao.itens > 0 },
    { chave: "etiquetas" as const, rotulo: `Etiquetas (${cartao.etiquetaIds.length})`, mostrar: cartao.etiquetaIds.length > 0 },
    { chave: "membros" as const, rotulo: `Membros (${cartao.membroIds.length})`, mostrar: cartao.membroIds.length > 0 },
    { chave: "anexos" as const, rotulo: `Anexos (${cartao.anexos})`, mostrar: cartao.anexos > 0 },
  ].filter((o) => o.mostrar);

  return (
    <Popover ancora={ancora} titulo="Copiar cartão" aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <label className="tq-titulo-secao">Título</label>
      <textarea value={titulo} onChange={(e) => setTitulo(e.target.value)} rows={3} className="tq-input mt-1 resize-none" />
      {opcoes.length > 0 && (
        <>
          <p className="tq-titulo-secao mt-3 mb-1">Manter…</p>
          {opcoes.map((o) => (
            <div key={o.chave} className="flex items-center gap-2 py-1">
              <Checkbox marcado={manter[o.chave]} aoMudar={(v) => setManter({ ...manter, [o.chave]: v })} rotulo={o.rotulo} />
              <span className="cursor-pointer" onClick={() => setManter({ ...manter, [o.chave]: !manter[o.chave] })}>
                {o.rotulo}
              </span>
            </div>
          ))}
        </>
      )}
      <p className="tq-titulo-secao mt-3 mb-2">Copiar para…</p>
      <SeletorDestino destino={destino} cartaoId={null} />
      <button
        type="button"
        disabled={!destino.lista}
        onClick={() => {
          if (!destino.lista) return;
          const listaId = destino.lista.id;
          enviar(() => copiarCartao(cartaoId, { titulo, listaId, indice: destino.indice }, manter));
          aoFechar();
        }}
        className="tq-botao tq-botao-azul mt-4"
      >
        Criar cartão
      </button>
    </Popover>
  );
}

// ---------- Capa ----------

export function BalaoCapa({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId: string }) {
  const { quadro, mudar, enviar, escuro } = useQuadro();
  const cartao = acharCartao(quadro, cartaoId)?.cartao;
  const router = useRouter();
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [anexos, setAnexos] = useState<AnexoDados[]>([]);
  const temAnexos = (cartao?.anexos ?? 0) > 0;
  useEffect(() => {
    if (!temAnexos) return;
    let vivo = true;
    lerDetalhes(cartaoId).then((d) => vivo && d && setAnexos(d.anexos));
    return () => {
      vivo = false;
    };
  }, [cartaoId, temAnexos]);
  if (!cartao) return null;
  const imagens = anexos.filter(ehImagem);
  const temCapa = !!cartao.capaCor || !!cartao.capaAnexoId;

  function aplicar(patch: { capaCor?: string | null; capaAnexoId?: string | null; capaCheia?: boolean }) {
    mudar((q) =>
      comCartao(q, cartaoId, (c) => ({
        ...c,
        ...patch,
        ...(patch.capaCor ? { capaAnexoId: null, capaImagem: false } : {}),
        ...(patch.capaAnexoId !== undefined ? { capaImagem: !!patch.capaAnexoId } : {}),
        ...(patch.capaAnexoId ? { capaCor: null } : {}),
      })),
    );
    enviar(() => atualizarCartao(cartaoId, patch));
  }

  const amostra = (cheia: boolean) => {
    const capa = cartao.capaCor ? corDaEtiqueta(cartao.capaCor, escuro) : "var(--tq-botao-forte)";
    return (
      <button
        type="button"
        disabled={!temCapa}
        onClick={() => aplicar({ capaCheia: cheia })}
        className="h-16 overflow-hidden rounded-[3px] p-0"
        style={{
          outline: temCapa && cartao.capaCheia === cheia ? "2px solid var(--tq-foco)" : undefined,
          outlineOffset: 1,
          background: cheia ? capa : "var(--tq-cartao)",
          boxShadow: "var(--tq-sombra)",
        }}
      >
        {!cheia && <span className="block h-7" style={{ background: capa }} />}
        <span className="mx-2 mt-2 block h-1.5 w-3/4 rounded" style={{ background: cheia ? "#ffffff88" : "var(--tq-botao-forte)" }} />
        <span className="mx-2 mt-1 block h-1.5 w-1/2 rounded" style={{ background: cheia ? "#ffffff66" : "var(--tq-botao-forte)" }} />
      </button>
    );
  };

  return (
    <Popover ancora={ancora} titulo="Capa" aoFechar={aoFechar} aoVoltar={aoVoltar}>
      <p className="tq-titulo-secao mb-2">Tamanho</p>
      <div className="grid grid-cols-2 gap-2">
        {amostra(false)}
        {amostra(true)}
      </div>
      {temCapa && (
        <button type="button" onClick={() => aplicar({ capaCor: null, capaAnexoId: null, capaCheia: false })} className="tq-botao mt-2 w-full justify-center">
          Remover capa
        </button>
      )}
      <p className="tq-titulo-secao mt-4 mb-2">Cores</p>
      <div className="grid grid-cols-5 gap-2">
        {CORES_CAPA.map((c) => (
          <button
            key={c}
            type="button"
            title={nomeDaCor(c)}
            onClick={() => aplicar({ capaCor: c })}
            className="h-8 rounded-[3px]"
            style={{
              backgroundColor: corDaEtiqueta(c, escuro),
              outline: cartao.capaCor === c ? "2px solid var(--tq-foco)" : undefined,
              outlineOffset: 1,
            }}
          />
        ))}
      </div>
      {imagens.length > 0 && (
        <>
          <p className="tq-titulo-secao mt-4 mb-2">Anexos</p>
          <div className="grid grid-cols-3 gap-2">
            {imagens.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => aplicar({ capaAnexoId: a.id })}
                className="h-12 overflow-hidden rounded-[3px]"
                style={{ outline: cartao.capaAnexoId === a.id ? "2px solid var(--tq-foco)" : undefined, outlineOffset: 1 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urlDoAnexo(a)} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </>
      )}
      <button type="button" onClick={() => arquivo.current?.click()} className="tq-botao mt-3 w-full justify-center" disabled={enviando}>
        {enviando ? "Enviando…" : "Carregar uma imagem de capa"}
      </button>
      <input
        ref={arquivo}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setEnviando(true);
          // a rota já transforma a primeira imagem em capa; tira a cor para ela aparecer
          if (cartao.capaCor) await atualizarCartao(cartaoId, { capaCor: null });
          await enviarArquivos(cartaoId, [f]);
          setEnviando(false);
          router.refresh();
        }}
      />
    </Popover>
  );
}

// ---------- Anexo ----------

export function BalaoAnexo({ ancora, aoFechar, aoVoltar, cartaoId }: Base & { cartaoId: string }) {
  const { enviar } = useQuadro();
  const router = useRouter();
  const arquivo = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [nome, setNome] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);

  return (
    <Popover ancora={ancora} titulo="Anexar" aoFechar={aoFechar} aoVoltar={aoVoltar} largura={360}>
      <p className="tq-titulo-secao mb-1">Anexe um arquivo do seu computador</p>
      <p className="mb-2 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
        Você também pode arrastar e soltar arquivos no cartão. Até 4 MB por arquivo.
      </p>
      <button type="button" onClick={() => arquivo.current?.click()} disabled={enviando} className="tq-botao w-full justify-center">
        {enviando ? "Enviando…" : "Escolher um arquivo"}
      </button>
      <input
        ref={arquivo}
        type="file"
        multiple
        className="hidden"
        onChange={async (e) => {
          const lista = Array.from(e.target.files ?? []);
          if (!lista.length) return;
          setEnviando(true);
          const falhas = await enviarArquivos(cartaoId, lista);
          setEnviando(false);
          setErros(falhas);
          router.refresh();
          if (!falhas.length) aoFechar();
        }}
      />
      {erros.map((e) => (
        <p key={e} className="mt-2 text-xs" style={{ color: "var(--tq-perigo)" }}>
          {e}
        </p>
      ))}
      <hr className="my-3" style={{ borderColor: "var(--tq-borda)" }} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^https?:\/\//i.test(url.trim())) return;
          enviar(() => anexarLink(cartaoId, url.trim(), nome));
          aoFechar();
        }}
      >
        <label className="tq-titulo-secao">Pesquise ou cole um link</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="tq-input mt-1" />
        <label className="tq-titulo-secao mt-3 block">Texto de exibição (opcional)</label>
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Texto a ser exibido" className="tq-input mt-1" />
        <button className="tq-botao tq-botao-azul mt-3">Inserir</button>
      </form>
    </Popover>
  );
}
