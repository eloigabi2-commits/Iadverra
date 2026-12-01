"use client";

import "./quadro.css";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { arquivadosDoQuadro, atualizarQuadro, cartaoAvulso, criarLista, criarQuadro, moverCartao, moverLista } from "@/app/painel/quadros/actions";
import type { CartaoComLista } from "@/lib/quadro-dados";
import { FUNDOS, CORES_SOLIDAS, fundoDoQuadro, posEntre } from "@/lib/quadro";
import CartaoAberto from "./CartaoAberto";
import CartaoFrente from "./CartaoFrente";
import { Contexto, useQuadro, type QuadroCtx } from "./contexto";
import EditorRapido from "./EditorRapido";
import BalaoFiltro, { FILTRO_VAZIO, contarFiltros, passaNoFiltro, type Filtro } from "./Filtro";
import { IconeCompartilhar, IconeEstrela, IconeFiltro, IconeGrade, IconeLupa, IconeMais, IconePontos, IconeQuadro, IconeX } from "./Icones";
import Lista, { type Lacuna } from "./Lista";
import MenuQuadro, { type Tema } from "./MenuQuadro";
import { Avatar } from "./Pecas";
import Popover from "./Popover";
import type { CartaoDados, ListaDados, QuadroDados, QuadroResumo } from "./tipos";
import { moverLocal } from "./util";
import { usePreferencia, useTemaEscuro } from "./preferencias";

// Põe os cartões avulsos (arquivados, aberto pelo link) nas listas deles, sem repetir
function mesclar(q: QuadroDados, avulsos: CartaoComLista[]): QuadroDados {
  if (!avulsos.length) return q;
  const presentes = new Set(q.listas.flatMap((l) => l.cartoes.map((c) => c.id)));
  const porLista = new Map<string, CartaoDados[]>();
  for (const { listaId, ...c } of avulsos) {
    if (!presentes.has(c.id)) porLista.set(listaId, [...(porLista.get(listaId) ?? []), c]);
  }
  if (!porLista.size) return q;
  return {
    ...q,
    listas: q.listas.map((l) =>
      porLista.has(l.id) ? { ...l, cartoes: [...l.cartoes, ...porLista.get(l.id)!].sort((a, b) => a.pos - b.pos) } : l,
    ),
  };
}

function semCartoes(q: QuadroDados, ids: Set<string>): QuadroDados {
  return { ...q, listas: q.listas.map((l) => ({ ...l, cartoes: l.cartoes.filter((c) => !ids.has(c.id)) })) };
}

// ---------- arrastar e soltar ----------

type Pressao = {
  tipo: "cartao" | "lista";
  id: string;
  listaId: string;
  x0: number;
  y0: number;
  rect: DOMRect;
  toque: boolean;
  ativo: boolean;
  timer: ReturnType<typeof setTimeout> | null;
};

type Arrasto = { tipo: "cartao" | "lista"; id: string; largura: number; altura: number; dx: number; dy: number; x: number; y: number };

export default function QuadroKanban({
  quadro: doServidor,
  quadros,
  autor,
  cartaoInicial,
}: {
  quadro: QuadroDados;
  quadros: QuadroResumo[];
  autor: string;
  cartaoInicial: string | null;
}) {
  // cópia local para tudo responder na hora; volta a seguir o servidor quando ele manda dados novos
  // o servidor manda só os cartões à vista; arquivados e o cartão aberto pelo link
  // vêm sob demanda ("avulsos") e são mesclados ao quadro
  const [avulsos, setAvulsos] = useState<CartaoComLista[]>([]);
  const [arquivadosCarregados, setArquivadosCarregados] = useState(false);
  const [quadro, setQuadro] = useState(doServidor);
  const [ultimoDoServidor, setUltimoDoServidor] = useState(doServidor);
  if (doServidor !== ultimoDoServidor) {
    setUltimoDoServidor(doServidor);
    setQuadro(mesclar(doServidor, avulsos));
  }
  const quadroRef = useRef(quadro);
  useEffect(() => {
    quadroRef.current = quadro;
  }, [quadro]);

  const [, iniciarTransicao] = useTransition();
  const enviar = useCallback((acao: () => Promise<unknown>) => iniciarTransicao(async () => void (await acao())), []);
  const mudar = useCallback((f: (q: QuadroDados) => QuadroDados) => setQuadro((q) => f(q)), []);

  const trocarAvulsos = useCallback((antigos: CartaoComLista[], novos: CartaoComLista[]) => {
    // os que sumiram da leitura nova (excluídos, restaurados) saem; os novos entram
    const sairam = new Set(antigos.map((a) => a.id).filter((id) => !novos.some((n) => n.id === id)));
    setAvulsos(novos);
    setQuadro((q) => mesclar(sairam.size ? semCartoes(q, sairam) : q, novos));
  }, []);

  const carregarArquivados = useCallback(async () => {
    const lista = await arquivadosDoQuadro(doServidor.id);
    trocarAvulsos(avulsos, lista);
    setArquivadosCarregados(true);
  }, [doServidor.id, avulsos, trocarAvulsos]);

  // a cada versão nova do servidor, os avulsos também são relidos
  useEffect(() => {
    if (!avulsos.length) return;
    let vivo = true;
    arquivadosDoQuadro(doServidor.id).then((lista) => vivo && trocarAvulsos(avulsos, lista));
    return () => {
      vivo = false;
    };
    // só quando o servidor manda dados novos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doServidor]);

  // cartão aberto pelo link (?c=) que não está à vista: arquivado ou numa lista arquivada
  const [procurandoInicial, setProcurandoInicial] = useState(
    () => !!cartaoInicial && !doServidor.listas.some((l) => l.cartoes.some((c) => c.id === cartaoInicial)),
  );
  useEffect(() => {
    if (!procurandoInicial || !cartaoInicial) return;
    cartaoAvulso(doServidor.id, cartaoInicial).then((c) => {
      if (c) trocarAvulsos([], [c]);
      setProcurandoInicial(false);
    });
  }, [procurandoInicial, cartaoInicial, doServidor.id, trocarAvulsos]);

  const [tema, setTema, escuro] = useTemaEscuro();
  const [etiquetasAbertasTxt, setEtiquetasAbertas] = usePreferencia("tq-etiquetas-abertas", "0");
  const [recolhidasTxt, setRecolhidas] = usePreferencia(`tq-recolhidas-${quadro.id}`, "[]");
  const recolhidas = useMemo(() => {
    try {
      return new Set<string>(JSON.parse(recolhidasTxt) as string[]);
    } catch {
      return new Set<string>();
    }
  }, [recolhidasTxt]);
  // mesma lista de favoritos da tela "Seus quadros"
  const [favoritosTxt, setFavoritos] = usePreferencia("tq-favoritos-lista", "");
  const favoritos = favoritosTxt.split(",").filter(Boolean);
  const favorito = favoritos.includes(quadro.id);

  const [aberto, setAberto] = useState<string | null>(cartaoInicial);
  // o clique que termina um arrasto não abre o cartão
  const ultimoArrasto = useRef(0);
  const abrirCartao = useCallback((id: string | null) => {
    if (Date.now() - ultimoArrasto.current < 250) return;
    setAberto(id);
    history.replaceState(null, "", id ? `?c=${id}` : location.pathname);
  }, []);

  const [filtro, setFiltro] = useState<Filtro>(FILTRO_VAZIO);
  const [balaoFiltro, setBalaoFiltro] = useState<HTMLElement | null>(null);
  const botaoFiltro = useRef<HTMLButtonElement>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const [rapido, setRapido] = useState<{ id: string; rect: DOMRect } | null>(null);
  const [editandoNome, setEditandoNome] = useState(false);
  const [aviso, setAviso] = useState("");

  const ctx: QuadroCtx = useMemo(
    () => ({
      quadro,
      mudar,
      enviar,
      escuro,
      autor,
      quadros,
      etiquetasAbertas: etiquetasAbertasTxt === "1",
      alternarEtiquetasAbertas: () => setEtiquetasAbertas(etiquetasAbertasTxt === "1" ? "0" : "1"),
      abrirCartao,
      arquivadosCarregados,
      carregarArquivados,
    }),
    // setEtiquetasAbertas muda a cada render, mas só grava no armazenamento
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quadro, mudar, enviar, escuro, autor, quadros, etiquetasAbertasTxt, abrirCartao, arquivadosCarregados, carregarArquivados],
  );

  const etiquetasPorId = useMemo(() => new Map(quadro.etiquetas.map((e) => [e.id, e])), [quadro.etiquetas]);
  const membrosPorId = useMemo(() => new Map(quadro.membros.map((m) => [m.id, m])), [quadro.membros]);
  const listas = quadro.listas.filter((l) => !l.arquivada);
  const totalFiltros = contarFiltros(filtro);
  const visiveisPorLista = useMemo(() => {
    const mapa = new Map<string, CartaoDados[]>();
    for (const l of quadro.listas) mapa.set(l.id, l.cartoes.filter((c) => !c.arquivado && (totalFiltros === 0 || passaNoFiltro(c, filtro))));
    return mapa;
  }, [quadro.listas, filtro, totalFiltros]);

  // ---------- arrastar ----------
  // Ponteiro (mouse e toque) em vez do arrastar nativo do HTML: dá o cartão inclinado
  // seguindo o ponteiro, como no Trello, e funciona no celular com toque longo
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  const [lacuna, setLacuna] = useState<Lacuna | null>(null);
  const [alvoLista, setAlvoLista] = useState<string | null>(null);
  const pressao = useRef<Pressao | null>(null);
  const canvas = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let lacunaAtual: Lacuna | null = null;
    let alvoListaAtual: string | null = null;
    let ponteiro = { x: 0, y: 0 };
    let raf: number | null = null;

    function calcularAlvo() {
      const p = pressao.current;
      if (!p?.ativo) return;
      const { x, y } = ponteiro;
      if (p.tipo === "cartao") {
        const sob = document
          .elementsFromPoint(x, y)
          .map((el) => (el as HTMLElement).closest<HTMLElement>("[data-lista-id]"))
          .find(Boolean);
        if (!sob) return;
        const cartoes = Array.from(sob.querySelectorAll<HTMLElement>("[data-cartao-id]"));
        const antes = cartoes.find((el) => {
          const r = el.getBoundingClientRect();
          return y < r.top + r.height / 2;
        });
        // abaixo do último cartão desenhado de uma lista longa: entra antes do primeiro ainda não desenhado
        const seguinte = sob.querySelector<HTMLElement>("[data-proximo-cartao]")?.dataset.proximoCartao ?? null;
        const nova: Lacuna = { listaId: sob.dataset.listaId!, antesDe: antes?.dataset.cartaoId ?? seguinte, altura: p.rect.height };
        if (!lacunaAtual || lacunaAtual.listaId !== nova.listaId || lacunaAtual.antesDe !== nova.antesDe) {
          lacunaAtual = nova;
          setLacuna(nova);
        }
      } else {
        const colunas = Array.from(document.querySelectorAll<HTMLElement>("[data-lista-col]")).filter((el) => el.dataset.listaCol !== p.id);
        const antes = colunas.find((el) => {
          const r = el.getBoundingClientRect();
          return x < r.left + r.width / 2;
        });
        const novo = antes?.dataset.listaCol ?? "__fim";
        if (alvoListaAtual !== novo) {
          alvoListaAtual = novo;
          setAlvoLista(novo);
        }
      }
    }

    // rola o quadro e a lista quando o ponteiro encosta nas bordas
    function rolarNasBordas() {
      const p = pressao.current;
      if (!p?.ativo) return;
      const { x, y } = ponteiro;
      const c = canvas.current;
      if (c) {
        const r = c.getBoundingClientRect();
        if (x < r.left + 80) c.scrollLeft -= Math.ceil((r.left + 80 - x) / 4);
        else if (x > r.right - 80) c.scrollLeft += Math.ceil((x - r.right + 80) / 4);
      }
      if (p.tipo === "cartao") {
        const rolagem = document
          .elementsFromPoint(x, y)
          .map((el) => (el as HTMLElement).closest<HTMLElement>("[data-lista-id]")?.querySelector<HTMLElement>("[data-lista-rolagem]"))
          .find(Boolean);
        if (rolagem) {
          const r = rolagem.getBoundingClientRect();
          if (y < r.top + 48) rolagem.scrollTop -= Math.ceil((r.top + 48 - y) / 3);
          else if (y > r.bottom - 48) rolagem.scrollTop += Math.ceil((y - r.bottom + 48) / 3);
        }
      }
      calcularAlvo();
      raf = requestAnimationFrame(rolarNasBordas);
    }

    function ativar() {
      const p = pressao.current;
      if (!p || p.ativo) return;
      p.ativo = true;
      document.body.style.userSelect = "none";
      const { x, y } = ponteiro;
      setArrasto({ tipo: p.tipo, id: p.id, largura: p.rect.width, altura: p.rect.height, dx: p.x0 - p.rect.left, dy: p.y0 - p.rect.top, x, y });
      const q = quadroRef.current;
      if (p.tipo === "cartao") {
        const abertos = q.listas.find((l) => l.id === p.listaId)?.cartoes.filter((c) => !c.arquivado) ?? [];
        const i = abertos.findIndex((c) => c.id === p.id);
        lacunaAtual = { listaId: p.listaId, antesDe: abertos[i + 1]?.id ?? null, altura: p.rect.height };
        setLacuna(lacunaAtual);
      } else {
        const ls = q.listas.filter((l) => !l.arquivada);
        alvoListaAtual = ls[ls.findIndex((l) => l.id === p.id) + 1]?.id ?? "__fim";
        setAlvoLista(alvoListaAtual);
      }
      if (p.toque) navigator.vibrate?.(15);
      raf = requestAnimationFrame(rolarNasBordas);
    }

    function encerrar() {
      const p = pressao.current;
      pressao.current = null;
      if (p?.timer) clearTimeout(p.timer);
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      document.body.style.userSelect = "";
      if (!p?.ativo) return;
      ultimoArrasto.current = Date.now();

      const q = quadroRef.current;
      if (p.tipo === "cartao" && lacunaAtual) {
        const { listaId, antesDe } = lacunaAtual;
        const abertos = q.listas.find((l) => l.id === p.listaId)?.cartoes.filter((c) => !c.arquivado) ?? [];
        const proximo = abertos[abertos.findIndex((c) => c.id === p.id) + 1]?.id ?? null;
        const r = moverLocal(q, p.id, listaId, antesDe);
        if (r && !(listaId === p.listaId && antesDe === proximo)) {
          setQuadro(r.quadro);
          enviar(() => moverCartao(p.id, listaId, r.pos));
        }
      }
      if (p.tipo === "lista" && alvoListaAtual) {
        const ls = q.listas.filter((l) => !l.arquivada && l.id !== p.id);
        const i = alvoListaAtual === "__fim" ? ls.length : ls.findIndex((l) => l.id === alvoListaAtual);
        const original = q.listas.filter((l) => !l.arquivada);
        const mesmoLugar = original[original.findIndex((l) => l.id === p.id) + 1]?.id === ls[i]?.id;
        if (!mesmoLugar) {
          const pos = posEntre(ls[i - 1]?.pos ?? null, ls[i]?.pos ?? null);
          setQuadro({ ...q, listas: q.listas.map((l) => (l.id === p.id ? { ...l, pos } : l)).sort((a, b) => a.pos - b.pos) });
          enviar(() => moverLista(p.id, pos));
        }
      }
      lacunaAtual = null;
      alvoListaAtual = null;
      setArrasto(null);
      setLacuna(null);
      setAlvoLista(null);
    }

    function mover(e: PointerEvent) {
      const p = pressao.current;
      if (!p) return;
      ponteiro = { x: e.clientX, y: e.clientY };
      if (!p.ativo) {
        const distancia = Math.hypot(e.clientX - p.x0, e.clientY - p.y0);
        // no toque, mexer antes do toque longo é rolar a tela, não arrastar
        if (p.toque) {
          if (distancia > 8) encerrar();
        } else if (distancia > 5) ativar();
        return;
      }
      setArrasto((a) => (a ? { ...a, x: e.clientX, y: e.clientY } : a));
      calcularAlvo();
    }

    function comecou(e: Event) {
      ponteiro = (e as CustomEvent<{ x: number; y: number }>).detail;
    }

    // durante o arrasto pelo toque, a tela não rola junto
        window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", encerrar);
    window.addEventListener("pointercancel", encerrar);
    window.addEventListener("touchmove", bloquearRolagem, { passive: false });
    window.addEventListener("tq-pressao", comecou);
    window.addEventListener("tq-ativar", ativar);
    return () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", encerrar);
      window.removeEventListener("pointercancel", encerrar);
      window.removeEventListener("touchmove", bloquearRolagem);
      window.removeEventListener("tq-pressao", comecou);
      window.removeEventListener("tq-ativar", ativar);
    };
  }, [enviar]);

  const comecarPressao = useCallback((e: React.PointerEvent<HTMLElement>, tipo: "cartao" | "lista", id: string, listaId: string) => {
    if (e.button !== 0 || id.startsWith("novo-")) return;
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    const el = tipo === "lista" ? e.currentTarget.closest<HTMLElement>("[data-lista-col]") : e.currentTarget;
    if (!el) return;
    const toque = e.pointerType !== "mouse";
    pressao.current = { tipo, id, listaId, x0: e.clientX, y0: e.clientY, rect: el.getBoundingClientRect(), toque, ativo: false, timer: null };
    window.dispatchEvent(new CustomEvent("tq-pressao", { detail: { x: e.clientX, y: e.clientY } }));
    // no toque, o arrasto começa com o toque longo (como no app do Trello)
    if (toque) pressao.current.timer = setTimeout(() => window.dispatchEvent(new Event("tq-ativar")), 350);
  }, []);

  const aoPressionarCartao = useCallback(
    (e: React.PointerEvent<HTMLElement>, cartao: CartaoDados) => {
      const listaId = e.currentTarget.closest<HTMLElement>("[data-lista-id]")?.dataset.listaId ?? "";
      comecarPressao(e, "cartao", cartao.id, listaId);
    },
    [comecarPressao],
  );
  const aoPressionarLista = useCallback(
    (e: React.PointerEvent<HTMLElement>, lista: ListaDados) => comecarPressao(e, "lista", lista.id, lista.id),
    [comecarPressao],
  );
  const aoEditarRapido = useCallback((el: HTMLElement, cartao: CartaoDados) => setRapido({ id: cartao.id, rect: el.getBoundingClientRect() }), []);

  // ---------- atalhos de teclado do Trello ----------
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName) || alvo.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (aberto || rapido) return;
      if (e.key === "f") {
        e.preventDefault();
        setBalaoFiltro(botaoFiltro.current);
      } else if (e.key === "x") {
        setFiltro(FILTRO_VAZIO);
      } else if (e.key === "q") {
        const eu = quadroRef.current.membros.find((m) => m.nome === autor);
        if (eu) setFiltro((f) => ({ ...f, membros: f.membros.includes(eu.id) ? f.membros.filter((m) => m !== eu.id) : [...f.membros, eu.id] }));
      } else if (e.key === ";") {
        setEtiquetasAbertas(etiquetasAbertasTxt === "1" ? "0" : "1");
      } else if (e.key === "Escape") {
        setMenuAberto(false);
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  // o cartão do endereço (?c=) pode ter sido movido para outro quadro ou excluído
  const cartaoAbertoExiste = !!aberto && quadro.listas.some((l) => l.cartoes.some((c) => c.id === aberto));
  useEffect(() => {
    if (aberto && !cartaoAbertoExiste && !procurandoInicial && location.search.includes("c=")) history.replaceState(null, "", location.pathname);
  }, [aberto, cartaoAbertoExiste, procurandoInicial]);

  const cartaoArrastado = arrasto?.tipo === "cartao" ? quadro.listas.flatMap((l) => l.cartoes).find((c) => c.id === arrasto.id) : undefined;
  const listaArrastada = arrasto?.tipo === "lista" ? quadro.listas.find((l) => l.id === arrasto.id) : undefined;

  const colunas: React.ReactNode[] = [];
  for (const lista of listas) {
    if (arrasto?.tipo === "lista" && alvoLista === lista.id) colunas.push(<LacunaLista key="lacuna-lista" altura={arrasto.altura} />);
    if (arrasto?.tipo === "lista" && arrasto.id === lista.id) continue;
    colunas.push(
      <Lista
        key={lista.id}
        lista={lista}
        visiveis={visiveisPorLista.get(lista.id) ?? []}
        etiquetasPorId={etiquetasPorId}
        membrosPorId={membrosPorId}
        recolhida={recolhidas.has(lista.id)}
        aoRecolher={(v) => {
          const novo = new Set(recolhidas);
          if (v) novo.add(lista.id);
          else novo.delete(lista.id);
          setRecolhidas(JSON.stringify([...novo]));
        }}
        lacuna={lacuna}
        arrastandoId={arrasto?.tipo === "cartao" ? arrasto.id : null}
        arrastandoEsta={false}
        filtrando={totalFiltros > 0}
        aoPressionarCartao={aoPressionarCartao}
        aoPressionarLista={aoPressionarLista}
        aoEditarRapido={aoEditarRapido}
      />,
    );
  }
  if (arrasto?.tipo === "lista" && alvoLista === "__fim") colunas.push(<LacunaLista key="lacuna-lista" altura={arrasto.altura} />);

  return (
    <Contexto.Provider value={ctx}>
      <div className="tq fixed inset-0 z-30 flex flex-col" data-escuro={escuro ? "1" : "0"} style={{ background: "var(--tq-pagina)" }}>
        <BarraTopo quadros={quadros} tema={tema as Tema} aoTema={setTema} />

        <main className="relative flex min-h-0 flex-1 flex-col" style={{ background: fundoDoQuadro(quadro.cor) }}>
          {/* cabeçalho do quadro */}
          <header className="flex min-h-14 flex-wrap items-center gap-2 px-3 py-2 text-white backdrop-blur-[6px]" style={{ background: "#0000003d" }}>
            {editandoNome ? (
              <input
                autoFocus
                defaultValue={quadro.nome}
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") setEditandoNome(false);
                }}
                onBlur={(e) => {
                  const nome = e.target.value.trim();
                  setEditandoNome(false);
                  if (nome && nome !== quadro.nome) {
                    mudar((q) => ({ ...q, nome }));
                    enviar(() => atualizarQuadro(quadro.id, { nome }));
                  }
                }}
                className="h-8 min-w-48 rounded-[3px] bg-white px-3 text-lg font-bold text-[#172b4d] outline-none"
              />
            ) : (
              <button type="button" onClick={() => setEditandoNome(true)} className="h-8 truncate rounded-[3px] px-3 text-lg font-bold hover:bg-white/20">
                {quadro.nome}
              </button>
            )}
            <span className="flex h-8 items-center gap-1 rounded-[3px] bg-white/20 px-2 text-sm font-medium" title="Visualização em quadro">
              <IconeQuadro /> Quadro
            </span>

            <div className="ml-auto flex items-center gap-1">
              {quadro.membros.length > 0 && (
                <button type="button" className="mr-1 flex -space-x-1.5" onClick={() => setMenuAberto(true)} title="Membros do quadro">
                  {quadro.membros.slice(0, 5).map((m) => (
                    <Avatar key={m.id} nome={m.nome} tamanho={28} className="ring-2 ring-black/30" />
                  ))}
                  {quadro.membros.length > 5 && (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/30 text-xs font-semibold ring-2 ring-black/30">
                      +{quadro.membros.length - 5}
                    </span>
                  )}
                </button>
              )}
              <button
                ref={botaoFiltro}
                type="button"
                onClick={(e) => setBalaoFiltro(e.currentTarget)}
                title="Filtrar cartões (F)"
                className={`flex h-8 items-center gap-1.5 rounded-[3px] px-2 text-sm font-medium ${totalFiltros ? "bg-white text-[#172b4d]" : "hover:bg-white/20"}`}
              >
                <IconeFiltro />
                {totalFiltros > 0 && (
                  <>
                    <span className="rounded-full bg-[#0c66e4] px-1.5 text-xs leading-5 text-white">{totalFiltros}</span>
                    {Array.from(visiveisPorLista.values()).reduce((s, l) => s + l.length, 0)} cartões
                  </>
                )}
              </button>
              {totalFiltros > 0 && (
                <button type="button" onClick={() => setFiltro(FILTRO_VAZIO)} className="flex h-8 items-center rounded-[3px] px-2 text-sm font-medium hover:bg-white/20">
                  Limpar tudo
                </button>
              )}
              <button
                type="button"
                title={favorito ? "Remover dos favoritos" : "Favoritar"}
                onClick={() => setFavoritos((favorito ? favoritos.filter((x) => x !== quadro.id) : [...favoritos, quadro.id]).join(","))}
                className="flex h-8 w-8 items-center justify-center rounded-[3px] hover:bg-white/20"
              >
                <IconeEstrela cheia={favorito} className={favorito ? "text-[#f5cd47]" : ""} />
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(location.origin + location.pathname);
                  setAviso("Link do quadro copiado");
                  setTimeout(() => setAviso(""), 2000);
                }}
                className="flex h-8 items-center gap-1.5 rounded-[3px] bg-[#dcdfe4] px-3 text-sm font-medium text-[#172b4d] hover:bg-white"
              >
                <IconeCompartilhar /> Compartilhar
              </button>
              <button
                type="button"
                title="Menu"
                onClick={() => setMenuAberto(!menuAberto)}
                className="flex h-8 w-8 items-center justify-center rounded-[3px] hover:bg-white/20"
              >
                <IconePontos />
              </button>
            </div>
          </header>

          {/* listas */}
          <div ref={canvas} className="tq-rolagem-quadro flex min-h-0 flex-1 items-start gap-3 overflow-x-auto overflow-y-hidden px-3 pt-3 pb-20">
            {colunas}
            <NovaLista aoCriar={(nome) => enviar(() => criarLista(quadro.id, nome))} />
          </div>

          <BarraInferior quadros={quadros} />

          {aviso && (
            <div className="tq-aparecer absolute bottom-20 left-1/2 -translate-x-1/2 rounded-md px-4 py-2 text-sm text-white" style={{ background: "#1f1f21" }}>
              {aviso}
            </div>
          )}
        </main>

        {arrasto && (
          <div
            className="pointer-events-none fixed z-[70]"
            style={{
              left: arrasto.x - arrasto.dx,
              top: arrasto.y - arrasto.dy,
              width: arrasto.largura,
              transform: "rotate(4deg)",
              opacity: 0.95,
            }}
          >
            {cartaoArrastado && (
              <CartaoFrente
                cartao={cartaoArrastado}
                etiquetas={cartaoArrastado.etiquetaIds.map((id) => etiquetasPorId.get(id)).filter((e) => e !== undefined)}
                membros={cartaoArrastado.membroIds.map((id) => membrosPorId.get(id)).filter((m) => m !== undefined)}
                fantasma
              />
            )}
            {listaArrastada && (
              <div className="max-h-[70vh] overflow-hidden rounded-xl p-2" style={{ background: "var(--tq-lista)", boxShadow: "var(--tq-sombra-alta)" }}>
                <p className="px-2 py-1.5 font-semibold" style={{ color: "var(--tq-texto)" }}>
                  {listaArrastada.nome}
                </p>
                <div className="grid gap-2">
                  {(visiveisPorLista.get(listaArrastada.id) ?? []).slice(0, 8).map((c) => (
                    <div key={c.id} className="rounded-lg px-3 py-2" style={{ background: "var(--tq-cartao)", boxShadow: "var(--tq-sombra)", color: "var(--tq-texto)" }}>
                      {c.titulo}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {menuAberto && <MenuQuadro aoFechar={() => setMenuAberto(false)} tema={tema as Tema} aoTema={setTema} />}
        {balaoFiltro && <BalaoFiltro ancora={balaoFiltro} filtro={filtro} aoMudar={setFiltro} aoFechar={() => setBalaoFiltro(null)} />}
        {rapido && <EditorRapido cartaoId={rapido.id} rect={rapido.rect} aoFechar={() => setRapido(null)} />}
        {cartaoAbertoExiste && <CartaoAberto key={aberto} cartaoId={aberto!} />}
        <div id="tq-portal" />
      </div>
    </Contexto.Provider>
  );
}

function bloquearRolagem(e: TouchEvent) {
  // durante o arrasto pelo toque, a tela não rola junto
  if (document.body.style.userSelect === "none") e.preventDefault();
}

function LacunaLista({ altura }: { altura: number }) {
  return <div className="w-[272px] shrink-0 rounded-xl" style={{ height: Math.min(altura, 600), background: "#00000033" }} />;
}

function NovaLista({ aoCriar }: { aoCriar: (nome: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="flex h-11 w-[272px] shrink-0 items-center gap-2 rounded-xl px-3 font-medium text-white backdrop-blur-sm hover:bg-white/30"
        style={{ background: "#ffffff3d" }}
      >
        <IconeMais /> Adicionar outra lista
      </button>
    );
  }
  return (
    <form
      className="w-[272px] shrink-0 rounded-xl p-2"
      style={{ background: "var(--tq-lista)", boxShadow: "var(--tq-sombra)" }}
      onSubmit={(e) => {
        e.preventDefault();
        if (nome.trim()) aoCriar(nome.trim());
        setNome("");
      }}
    >
      <input
        autoFocus
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setAberto(false)}
        placeholder="Insira o nome da lista…"
        className="tq-input"
      />
      <div className="mt-2 flex items-center gap-1">
        <button className="tq-botao tq-botao-azul">Adicionar lista</button>
        <button type="button" onClick={() => setAberto(false)} className="rounded-[3px] p-2 hover:bg-[var(--tq-botao-hover)]" aria-label="Cancelar">
          <IconeX tamanho={20} />
        </button>
      </div>
    </form>
  );
}

// Barra de cima: atalho ao painel, pesquisa de cartões, "Criar" e a conta
function BarraTopo({ quadros, tema, aoTema }: { quadros: QuadroResumo[]; tema: Tema; aoTema: (t: Tema) => void }) {
  const { quadro, abrirCartao, autor } = useQuadro();
  const [busca, setBusca] = useState("");
  const [focado, setFocado] = useState(false);
  const [criar, setCriar] = useState<HTMLElement | null>(null);
  const [conta, setConta] = useState<HTMLElement | null>(null);
  const termo = busca.trim().toLowerCase();
  const resultados = termo
    ? quadro.listas
        .flatMap((l) => l.cartoes.map((c) => ({ c, l })))
        .filter(({ c }) => c.titulo.toLowerCase().includes(termo))
        .slice(0, 8)
    : [];

  return (
    <nav className="flex h-12 shrink-0 items-center gap-2 border-b px-2" style={{ background: "var(--tq-barra)", borderColor: "var(--tq-barra-borda)" }}>
      <Link href="/painel" title="Voltar ao painel" className="rounded-[3px] p-2 hover:bg-[var(--tq-botao-hover)]">
        <IconeGrade tamanho={20} />
      </Link>
      <Link href="/painel/quadros" className="flex items-center gap-1.5 rounded-[3px] px-2 py-1 font-bold hover:bg-[var(--tq-botao-hover)]">
        <span className="flex h-6 w-6 items-center justify-center rounded bg-[#0c66e4] text-white">
          <IconeQuadro />
        </span>
        <span className="hidden sm:inline">Quadros</span>
      </Link>
      <div className="relative mx-auto flex max-w-[780px] flex-1 items-center gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2" style={{ color: "var(--tq-texto-sutil)" }}>
            <IconeLupa />
          </span>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onFocus={() => setFocado(true)}
            onBlur={() => setTimeout(() => setFocado(false), 150)}
            placeholder="Pesquisar"
            className="h-8 w-full rounded-md border pr-2 pl-8 outline-none focus:border-[var(--tq-foco)]"
            style={{ background: "var(--tq-input)", borderColor: "var(--tq-input-borda)", color: "var(--tq-texto)" }}
          />
          {focado && termo && (
            <ul className="absolute top-10 right-0 left-0 z-50 rounded-lg p-2" style={{ background: "var(--tq-popover)", boxShadow: "var(--tq-sombra-alta)" }}>
              <li className="tq-titulo-secao px-2 pb-1">Cartões</li>
              {resultados.map(({ c, l }) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      abrirCartao(c.id);
                      setBusca("");
                    }}
                    className="block w-full rounded-[3px] px-2 py-1.5 text-left hover:bg-[var(--tq-botao-hover)]"
                  >
                    <span className="block truncate">{c.titulo}</span>
                    <span className="block text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                      {quadro.nome}: {l.nome}
                      {c.arquivado && " · arquivado"}
                    </span>
                  </button>
                </li>
              ))}
              {resultados.length === 0 && <li className="px-2 py-1.5" style={{ color: "var(--tq-texto-sutil)" }}>Nenhum cartão encontrado.</li>}
            </ul>
          )}
        </div>
        <button type="button" onClick={(e) => setCriar(e.currentTarget)} className="tq-botao tq-botao-azul h-8 min-h-0 py-0">
          Criar
        </button>
      </div>
      <button type="button" onClick={(e) => setConta(e.currentTarget)} className="rounded-full p-1 hover:bg-[var(--tq-botao-hover)]" title={autor}>
        <Avatar nome={autor} tamanho={24} />
      </button>

      {criar && <BalaoCriarQuadro ancora={criar} aoFechar={() => setCriar(null)} />}
      {conta && (
        <Popover ancora={conta} titulo="Conta" aoFechar={() => setConta(null)} largura={280}>
          <div className="mb-3 flex items-center gap-3">
            <Avatar nome={autor} tamanho={40} />
            <span className="font-semibold">{autor}</span>
          </div>
          <p className="tq-titulo-secao mb-1">Tema</p>
          {(
            [
              ["claro", "Claro"],
              ["escuro", "Escuro"],
              ["sistema", "Corresponder ao tema do sistema"],
            ] as const
          ).map(([valor, rotulo]) => (
            <label key={valor} className="flex cursor-pointer items-center gap-2 rounded-[3px] px-1 py-1.5 hover:bg-[var(--tq-botao)]">
              <input type="radio" name="tema-conta" checked={tema === valor} onChange={() => aoTema(valor)} />
              {rotulo}
            </label>
          ))}
          <hr className="my-2" style={{ borderColor: "var(--tq-borda)" }} />
          <Link href="/painel/quadros" className="block rounded-[3px] px-1 py-1.5 hover:bg-[var(--tq-botao)]">
            Todos os quadros ({quadros.length})
          </Link>
          <Link href="/painel" className="block rounded-[3px] px-1 py-1.5 hover:bg-[var(--tq-botao)]">
            Voltar ao painel
          </Link>
        </Popover>
      )}
    </nav>
  );
}

export function BalaoCriarQuadro({ ancora, aoFechar }: { ancora: HTMLElement; aoFechar: () => void }) {
  const [cor, setCor] = useState("oceano");
  const [nome, setNome] = useState("");
  const opcoes = [...Object.keys(FUNDOS).slice(0, 5), ...CORES_SOLIDAS.slice(0, 5)];
  return (
    <Popover ancora={ancora} titulo="Criar quadro" aoFechar={aoFechar}>
      <div className="mx-auto mb-3 flex h-[120px] w-[200px] items-start justify-center rounded-[3px] pt-3" style={{ background: fundoDoQuadro(cor) }}>
        <div className="grid grid-cols-3 gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-14 w-12 rounded-[3px] bg-white/70" />
          ))}
        </div>
      </div>
      <p className="tq-titulo-secao mb-1">Tela de fundo</p>
      <div className="mb-3 grid grid-cols-5 gap-1.5">
        {opcoes.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCor(c)}
            className="h-8 rounded-[3px]"
            style={{ background: fundoDoQuadro(c), outline: cor === c ? "2px solid var(--tq-foco)" : undefined, outlineOffset: 1 }}
          />
        ))}
      </div>
      <form action={criarQuadro}>
        <input type="hidden" name="cor" value={cor} />
        <label className="tq-titulo-secao">
          Título do quadro <span style={{ color: "var(--tq-perigo)" }}>*</span>
        </label>
        <input name="nome" autoFocus required value={nome} onChange={(e) => setNome(e.target.value)} className="tq-input mt-1" />
        {!nome.trim() && (
          <p className="mt-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
            👋 O título do quadro é obrigatório
          </p>
        )}
        <button disabled={!nome.trim()} className="tq-botao tq-botao-azul mt-3 w-full justify-center disabled:opacity-50">
          Criar
        </button>
      </form>
    </Popover>
  );
}

// Barra flutuante de baixo, como a do Trello: quadro atual e troca de quadro
function BarraInferior({ quadros }: { quadros: QuadroResumo[] }) {
  const { quadro } = useQuadro();
  const [trocar, setTrocar] = useState<HTMLElement | null>(null);
  return (
    <div
      className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl p-1"
      style={{ background: "var(--tq-barra)", boxShadow: "var(--tq-sombra-alta)" }}
    >
      <span className="flex h-9 items-center gap-2 rounded-lg px-3 font-medium" style={{ background: "var(--tq-selecionado)", color: "var(--tq-selecionado-texto)" }}>
        <IconeQuadro /> Quadro
      </span>
      <button type="button" onClick={(e) => setTrocar(e.currentTarget)} className="flex h-9 items-center gap-2 rounded-lg px-3 font-medium hover:bg-[var(--tq-botao-hover)]">
        <IconeGrade /> Mudar de quadros
      </button>
      {trocar && (
        <Popover ancora={trocar} titulo="Mudar de quadros" aoFechar={() => setTrocar(null)}>
          <ul className="grid gap-1">
            {quadros.map((q) => (
              <li key={q.id}>
                <Link
                  href={`/painel/quadros/${q.id}`}
                  className="flex items-center gap-3 rounded-[3px] px-1 py-1.5 hover:bg-[var(--tq-botao-hover)]"
                  style={q.id === quadro.id ? { background: "var(--tq-selecionado)" } : undefined}
                >
                  <span className="h-8 w-10 shrink-0 rounded-[3px]" style={{ background: fundoDoQuadro(q.cor) }} />
                  <span className="truncate font-medium">{q.nome}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Popover>
      )}
    </div>
  );
}

