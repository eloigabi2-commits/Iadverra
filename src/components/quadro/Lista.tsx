"use client";

import { memo, useEffect, useRef, useState } from "react";
import {
  arquivarCartoesDaLista,
  atualizarLista,
  copiarLista,
  criarCartao,
  moverLista,
  moverTodosOsCartoes,
  ordenarLista,
} from "@/app/painel/quadros/actions";
import { CORES_CAPA, corDaEtiqueta, nomeDaCor, posEntre } from "@/lib/quadro";
import CartaoFrente from "./CartaoFrente";
import { comLista, useQuadro } from "./contexto";
import { IconeMais, IconePontos, IconeRecolher, IconeX } from "./Icones";
import Popover, { ItemMenu } from "./Popover";
import type { CartaoDados, EtiquetaDados, ListaDados, MembroDados } from "./tipos";

export type Lacuna = { listaId: string; antesDe: string | null; altura: number };

type Props = {
  lista: ListaDados;
  visiveis: CartaoDados[];
  etiquetasPorId: Map<string, EtiquetaDados>;
  membrosPorId: Map<string, MembroDados>;
  recolhida: boolean;
  aoRecolher: (v: boolean) => void;
  lacuna: Lacuna | null;
  arrastandoId: string | null;
  arrastandoEsta: boolean;
  filtrando: boolean;
  aoPressionarCartao: (e: React.PointerEvent<HTMLElement>, cartao: CartaoDados) => void;
  aoPressionarLista: (e: React.PointerEvent<HTMLElement>, lista: ListaDados) => void;
  aoEditarRapido: (el: HTMLElement, cartao: CartaoDados) => void;
};

function corDaLista(cor: string | null, escuro: boolean) {
  if (!cor) return "var(--tq-lista)";
  return escuro ? corDaEtiqueta(`${cor}_light`, true) : corDaEtiqueta(`${cor}_light`, false);
}

function Lista(props: Props) {
  const { lista, visiveis, etiquetasPorId, membrosPorId, recolhida, lacuna, arrastandoId } = props;
  const { quadro, mudar, enviar, escuro } = useQuadro();
  const [editandoNome, setEditandoNome] = useState(false);
  const [compondo, setCompondo] = useState<"topo" | "fim" | null>(null);
  const [menu, setMenu] = useState<{ tipo: string; el: HTMLElement } | null>(null);
  // listas com milhares de cartões: desenha aos poucos, conforme a rolagem chega no fim
  const [limite, setLimite] = useState(POR_VEZ);
  const abertos = lista.cartoes.filter((c) => !c.arquivado);

  if (props.arrastandoEsta) {
    return <div data-lista-col={lista.id} className="w-[272px] shrink-0 self-stretch rounded-xl" style={{ background: "#00000033" }} />;
  }

  if (recolhida) {
    return (
      <div
        data-lista-col={lista.id}
        data-lista-id={lista.id}
        className="flex w-11 shrink-0 cursor-pointer flex-col items-center gap-3 rounded-xl py-3"
        style={{ background: corDaLista(lista.cor, escuro), boxShadow: "var(--tq-sombra)" }}
        onClick={() => props.aoRecolher(false)}
        title="Expandir lista"
      >
        <IconeRecolher />
        <span className="font-semibold [writing-mode:vertical-rl]" style={{ color: "var(--tq-texto)" }}>
          {lista.nome}
        </span>
        <span className="text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
          {abertos.length}
        </span>
      </div>
    );
  }

  function adicionar(titulo: string, noTopo: boolean) {
    const temporario: CartaoDados = {
      id: `novo-${Date.now()}`,
      titulo,
      pos: noTopo ? posEntre(null, abertos[0]?.pos ?? null) : posEntre(abertos.at(-1)?.pos ?? null, null),
      concluido: false,
      arquivado: false,
      inicio: null,
      entrega: null,
      capaAnexoId: null,
      capaImagem: false,
      capaCor: null,
      capaCheia: false,
      etiquetaIds: [],
      membroIds: [],
      temDescricao: false,
      anexos: 0,
      itens: 0,
      itensFeitos: 0,
      comentarios: 0,
      criadoEm: new Date().toISOString(),
    };
    mudar((q) => comLista(q, lista.id, (l) => ({ ...l, cartoes: [...l.cartoes, temporario].sort((a, b) => a.pos - b.pos) })));
    enviar(() => criarCartao(lista.id, titulo, noTopo));
  }

  const composer = (lugar: "topo" | "fim") => (
    <NovoCartao
      aoCriar={(t) => adicionar(t, lugar === "topo")}
      aoFechar={() => setCompondo(null)}
    />
  );

  const cartoes: React.ReactNode[] = [];
  const proximo = visiveis[limite]?.id ?? null;
  for (const c of visiveis.slice(0, limite)) {
    if (lacuna?.listaId === lista.id && lacuna.antesDe === c.id) cartoes.push(<LacunaVisual key="lacuna" altura={lacuna.altura} />);
    if (c.id === arrastandoId) continue;
    cartoes.push(
      <li key={c.id}>
        <CartaoFrente
          cartao={c}
          etiquetas={c.etiquetaIds.map((id) => etiquetasPorId.get(id)).filter((e) => e !== undefined)}
          membros={c.membroIds.map((id) => membrosPorId.get(id)).filter((m) => m !== undefined)}
          aoPressionar={props.aoPressionarCartao}
          aoEditarRapido={props.aoEditarRapido}
        />
      </li>,
    );
  }
  if (lacuna?.listaId === lista.id && lacuna.antesDe === proximo) cartoes.push(<LacunaVisual key="lacuna" altura={lacuna.altura} />);
  if (proximo) {
    cartoes.push(
      <Sentinela key="mais" proximo={proximo} restantes={visiveis.length - limite} aoChegar={() => setLimite((l) => l + POR_VEZ)} />,
    );
  }

  const fecharMenu = () => setMenu(null);
  const voltar = menu ? () => setMenu({ tipo: "acoes", el: menu.el }) : undefined;

  return (
    <section
      data-lista-col={lista.id}
      data-lista-id={lista.id}
      className="flex max-h-full w-[272px] shrink-0 flex-col rounded-xl pb-1"
      style={{ background: corDaLista(lista.cor, escuro), boxShadow: "var(--tq-sombra)", color: "var(--tq-texto-sutil)" }}
    >
      <header
        className="flex cursor-grab items-start gap-1 px-2 pt-2 active:cursor-grabbing"
        onPointerDown={(e) => !editandoNome && props.aoPressionarLista(e, lista)}
      >
        {editandoNome ? (
          <textarea
            autoFocus
            defaultValue={lista.nome}
            rows={1}
            onPointerDown={(e) => e.stopPropagation()}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
              if (e.key === "Escape") setEditandoNome(false);
            }}
            onBlur={(e) => {
              const nome = e.target.value.trim();
              setEditandoNome(false);
              if (nome && nome !== lista.nome) {
                mudar((q) => comLista(q, lista.id, (l) => ({ ...l, nome })));
                enviar(() => atualizarLista(lista.id, { nome }));
              }
            }}
            className="tq-input min-h-8 flex-1 resize-none py-1 font-semibold"
          />
        ) : (
          <h2
            onClick={() => setEditandoNome(true)}
            className="min-w-0 flex-1 cursor-pointer px-2 py-1.5 font-semibold break-words"
            style={{ color: "var(--tq-texto)" }}
          >
            {lista.nome}
          </h2>
        )}
        <span className="py-1.5 text-sm">{props.filtrando ? `${visiveis.length}/${abertos.length}` : abertos.length}</span>
        <button
          type="button"
          title="Recolher lista"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => props.aoRecolher(true)}
          className="rounded-lg p-2 hover:bg-[var(--tq-botao-hover)]"
        >
          <IconeRecolher />
        </button>
        <button
          type="button"
          title="Ações da lista"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => setMenu({ tipo: "acoes", el: e.currentTarget })}
          className="rounded-lg p-2 hover:bg-[var(--tq-botao-hover)]"
        >
          <IconePontos />
        </button>
      </header>

      <ol data-lista-rolagem={lista.id} className="tq-rolagem flex min-h-1 flex-col gap-2 overflow-x-hidden overflow-y-auto px-1.5 pt-1 pb-0.5 mx-0.5">
        {compondo === "topo" && <li>{composer("topo")}</li>}
        {cartoes}
        {compondo === "fim" && <li>{composer("fim")}</li>}
      </ol>

      {compondo !== "fim" && (
        <div className="px-2 pt-1">
          <button
            type="button"
            onClick={() => setCompondo("fim")}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-medium hover:bg-[var(--tq-botao-hover)]"
            style={{ color: "var(--tq-texto-sutil)" }}
          >
            <IconeMais />
            Adicionar um cartão
          </button>
        </div>
      )}

      {menu?.tipo === "acoes" && (
        <Popover ancora={menu.el} titulo="Ações da lista" aoFechar={fecharMenu}>
          <ItemMenu
            aoClicar={() => {
              setCompondo("topo");
              fecharMenu();
            }}
          >
            Adicionar cartão
          </ItemMenu>
          <ItemMenu aoClicar={() => setMenu({ tipo: "copiar", el: menu.el })}>Copiar lista</ItemMenu>
          <ItemMenu aoClicar={() => setMenu({ tipo: "mover", el: menu.el })}>Mover lista</ItemMenu>
          <ItemMenu aoClicar={() => setMenu({ tipo: "moverTodos", el: menu.el })}>Mover todos os cartões nesta lista</ItemMenu>
          <ItemMenu aoClicar={() => setMenu({ tipo: "ordenar", el: menu.el })}>Ordenar por…</ItemMenu>
          <hr className="my-2" style={{ borderColor: "var(--tq-borda)" }} />
          <p className="tq-titulo-secao mb-2">Alterar cor da lista</p>
          <div className="grid grid-cols-5 gap-1.5">
            {CORES_CAPA.map((c) => (
              <button
                key={c}
                type="button"
                title={nomeDaCor(c)}
                onClick={() => {
                  mudar((q) => comLista(q, lista.id, (l) => ({ ...l, cor: c })));
                  enviar(() => atualizarLista(lista.id, { cor: c }));
                }}
                className="h-8 rounded-[3px]"
                style={{
                  background: corDaEtiqueta(`${c}_light`, escuro),
                  outline: lista.cor === c ? "2px solid var(--tq-foco)" : undefined,
                  outlineOffset: 1,
                }}
              />
            ))}
          </div>
          {lista.cor && (
            <button
              type="button"
              className="tq-botao mt-2 w-full justify-center"
              onClick={() => {
                mudar((q) => comLista(q, lista.id, (l) => ({ ...l, cor: null })));
                enviar(() => atualizarLista(lista.id, { cor: null }));
              }}
            >
              <IconeX /> Remover cor
            </button>
          )}
          <hr className="my-2" style={{ borderColor: "var(--tq-borda)" }} />
          <ItemMenu
            aoClicar={() => {
              mudar((q) => comLista(q, lista.id, (l) => ({ ...l, arquivada: true })));
              enviar(() => atualizarLista(lista.id, { arquivada: true }));
              fecharMenu();
            }}
          >
            Arquivar esta lista
          </ItemMenu>
          <ItemMenu aoClicar={() => setMenu({ tipo: "arquivarTodos", el: menu.el })}>Arquivar todos os cartões nesta lista</ItemMenu>
        </Popover>
      )}

      {menu?.tipo === "copiar" && (
        <Popover ancora={menu.el} titulo="Copiar lista" aoFechar={fecharMenu} aoVoltar={voltar}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const nome = String(new FormData(e.currentTarget).get("nome") ?? "");
              enviar(() => copiarLista(lista.id, nome));
              fecharMenu();
            }}
          >
            <label className="tq-titulo-secao">Nome</label>
            <textarea name="nome" autoFocus defaultValue={lista.nome} rows={2} className="tq-input mt-1 resize-none" />
            <button className="tq-botao tq-botao-azul mt-3">Criar lista</button>
          </form>
        </Popover>
      )}

      {menu?.tipo === "mover" && (
        <Popover ancora={menu.el} titulo="Mover lista" aoFechar={fecharMenu} aoVoltar={voltar}>
          <MoverLista lista={lista} aoFechar={fecharMenu} />
        </Popover>
      )}

      {menu?.tipo === "moverTodos" && (
        <Popover ancora={menu.el} titulo="Mover todos os cartões nesta lista" aoFechar={fecharMenu} aoVoltar={voltar}>
          {quadro.listas
            .filter((l) => !l.arquivada)
            .map((l) => (
              <ItemMenu
                key={l.id}
                aoClicar={() => {
                  if (l.id !== lista.id) {
                    mudar((q) => {
                      const movidos = lista.cartoes.filter((c) => !c.arquivado);
                      let pos = Math.max(0, ...l.cartoes.map((c) => c.pos));
                      return {
                        ...q,
                        listas: q.listas.map((x) =>
                          x.id === lista.id
                            ? { ...x, cartoes: x.cartoes.filter((c) => c.arquivado) }
                            : x.id === l.id
                              ? { ...x, cartoes: [...x.cartoes, ...movidos.map((c) => ({ ...c, pos: (pos += 65536) }))] }
                              : x,
                        ),
                      };
                    });
                    enviar(() => moverTodosOsCartoes(lista.id, l.id));
                  }
                  fecharMenu();
                }}
              >
                {l.nome} {l.id === lista.id && "(atual)"}
              </ItemMenu>
            ))}
        </Popover>
      )}

      {menu?.tipo === "ordenar" && (
        <Popover ancora={menu.el} titulo="Ordenar lista" aoFechar={fecharMenu} aoVoltar={voltar}>
          {(
            [
              ["recentes", "Data de criação (mais recente primeiro)"],
              ["antigos", "Data de criação (mais antigo primeiro)"],
              ["nome", "Nome do cartão (em ordem alfabética)"],
              ["entrega", "Data de entrega"],
            ] as const
          ).map(([criterio, rotulo]) => (
            <ItemMenu
              key={criterio}
              aoClicar={() => {
                enviar(() => ordenarLista(lista.id, criterio));
                fecharMenu();
              }}
            >
              {rotulo}
            </ItemMenu>
          ))}
        </Popover>
      )}

      {menu?.tipo === "arquivarTodos" && (
        <Popover ancora={menu.el} titulo="Arquivar todos os cartões nesta lista?" aoFechar={fecharMenu} aoVoltar={voltar}>
          <p className="mb-3">
            Isso removerá do quadro todos os cartões nesta lista. Para ver os cartões arquivados e trazê-los de volta para o quadro, clique em
            “Menu” &gt; “Itens arquivados”.
          </p>
          <button
            type="button"
            className="tq-botao tq-botao-perigo w-full justify-center"
            onClick={() => {
              mudar((q) => comLista(q, lista.id, (l) => ({ ...l, cartoes: l.cartoes.map((c) => ({ ...c, arquivado: true })) })));
              enviar(() => arquivarCartoesDaLista(lista.id));
              fecharMenu();
            }}
          >
            Arquivar tudo
          </button>
        </Popover>
      )}
    </section>
  );
}

function MoverLista({ lista, aoFechar }: { lista: ListaDados; aoFechar: () => void }) {
  const { quadro, mudar, enviar } = useQuadro();
  const listas = quadro.listas.filter((l) => !l.arquivada);
  const atual = listas.findIndex((l) => l.id === lista.id);
  const [indice, setIndice] = useState(atual);
  return (
    <>
      <label className="rounded-[3px] px-2 py-1" style={{ background: "var(--tq-botao)", display: "block" }}>
        <span className="tq-titulo-secao block">Posição</span>
        <select value={indice} onChange={(e) => setIndice(Number(e.target.value))} className="w-full bg-transparent outline-none">
          {listas.map((l, i) => (
            <option key={l.id} value={i} style={{ background: "var(--tq-popover)" }}>
              {i + 1}
              {i === atual ? " (atual)" : ""}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="tq-botao tq-botao-azul mt-3"
        onClick={() => {
          const outras = listas.filter((l) => l.id !== lista.id);
          const pos = posEntre(outras[indice - 1]?.pos ?? null, outras[indice]?.pos ?? null);
          mudar((q) => ({ ...q, listas: q.listas.map((l) => (l.id === lista.id ? { ...l, pos } : l)).sort((a, b) => a.pos - b.pos) }));
          enviar(() => moverLista(lista.id, pos));
          aoFechar();
        }}
      >
        Mover
      </button>
    </>
  );
}

const POR_VEZ = 60;

// Fim da parte desenhada da lista: quando aparece na rolagem, desenha mais cartões.
// O arrasto usa "data-proximo-cartao" para soltar antes do primeiro que ainda não foi desenhado.
function Sentinela({ proximo, restantes, aoChegar }: { proximo: string; restantes: number; aoChegar: () => void }) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observador = new IntersectionObserver((entradas) => entradas.some((e) => e.isIntersecting) && aoChegar(), { rootMargin: "400px" });
    observador.observe(el);
    return () => observador.disconnect();
  }, [aoChegar, proximo]);
  return (
    <li ref={ref} data-proximo-cartao={proximo} className="py-2 text-center text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
      Carregando mais {restantes} cartões…
    </li>
  );
}

function LacunaVisual({ altura }: { altura: number }) {
  return <li className="shrink-0 rounded-lg" style={{ height: altura, background: "var(--tq-espaco-vazio)" }} />;
}

function NovoCartao({ aoCriar, aoFechar }: { aoCriar: (titulo: string) => void; aoFechar: () => void }) {
  const [titulo, setTitulo] = useState("");
  function enviar() {
    if (titulo.trim()) aoCriar(titulo.trim());
    setTitulo("");
  }
  return (
    <div>
      <textarea
        autoFocus
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            enviar();
          }
          if (e.key === "Escape") aoFechar();
        }}
        onBlur={() => {
          if (titulo.trim()) enviar();
        }}
        placeholder="Insira um título ou cole um link"
        rows={3}
        className="w-full resize-none rounded-lg px-3 py-2 outline-none"
        style={{ background: "var(--tq-cartao)", boxShadow: "var(--tq-sombra)", color: "var(--tq-texto)" }}
      />
      <div className="mt-2 flex items-center gap-1">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={enviar} className="tq-botao tq-botao-azul">
          Adicionar cartão
        </button>
        <button type="button" onClick={aoFechar} className="rounded-[3px] p-2 hover:bg-[var(--tq-botao-hover)]" aria-label="Cancelar">
          <IconeX tamanho={20} />
        </button>
      </div>
    </div>
  );
}

export default memo(Lista);
