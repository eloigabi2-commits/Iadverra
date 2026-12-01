"use client";

import { useEffect, useState } from "react";
import {
  atividadesDoQuadro,
  atualizarCartao,
  atualizarLista,
  atualizarQuadro,
  criarMembro,
  excluirCartao,
  excluirLista,
  excluirMembro,
  type AtividadeDados,
} from "@/app/painel/quadros/actions";
import { CORES_SOLIDAS, FUNDOS, dataCompleta, fundoDoQuadro } from "@/lib/quadro";
import { BalaoEtiquetas } from "./Baloes";
import { comCartao, comLista, useQuadro } from "./contexto";
import { IconeArquivo, IconeAtividade, IconeEtiqueta, IconeInfo, IconeLua, IconeMembro, IconePaleta, IconeVoltar, IconeX } from "./Icones";
import Markdown from "./Markdown";
import { Avatar } from "./Pecas";
import Popover from "./Popover";

export type Tema = "claro" | "escuro" | "sistema";
type Vista = "menu" | "sobre" | "atividade" | "arquivados" | "fundo" | "membros" | "tema";

const TITULOS: Record<Vista, string> = {
  menu: "Menu",
  sobre: "Sobre este quadro",
  atividade: "Atividade",
  arquivados: "Itens arquivados",
  fundo: "Alterar plano de fundo",
  membros: "Membros",
  tema: "Tema",
};

export default function MenuQuadro({ aoFechar, tema, aoTema }: { aoFechar: () => void; tema: Tema; aoTema: (t: Tema) => void }) {
  const [vista, setVista] = useState<Vista>("menu");
  const [etiquetas, setEtiquetas] = useState<HTMLElement | null>(null);

  return (
    <aside
      className="tq-aparecer fixed top-12 right-0 bottom-0 z-40 flex w-[min(339px,100vw)] flex-col"
      style={{ background: "var(--tq-popover)", boxShadow: "var(--tq-sombra-alta)", color: "var(--tq-texto)" }}
    >
      <header className="relative flex h-12 shrink-0 items-center justify-center border-b px-10 font-semibold" style={{ borderColor: "var(--tq-borda)" }}>
        {vista !== "menu" && (
          <button type="button" onClick={() => setVista("menu")} className="absolute left-2 rounded-md p-1.5 hover:bg-[var(--tq-botao-hover)]" aria-label="Voltar">
            <IconeVoltar />
          </button>
        )}
        {TITULOS[vista]}
        <button type="button" onClick={aoFechar} className="absolute right-2 rounded-md p-1.5 hover:bg-[var(--tq-botao-hover)]" aria-label="Fechar menu">
          <IconeX />
        </button>
      </header>
      <div className="tq-rolagem flex-1 overflow-y-auto p-3">
        {vista === "menu" && (
          <ul className="grid gap-0.5">
            <ItemDoMenu icone={<IconeInfo />} rotulo="Sobre este quadro" aoClicar={() => setVista("sobre")} />
            <ItemDoMenu icone={<IconeAtividade />} rotulo="Atividade" aoClicar={() => setVista("atividade")} />
            <ItemDoMenu icone={<IconeArquivo />} rotulo="Itens arquivados" aoClicar={() => setVista("arquivados")} />
            <hr className="my-2" style={{ borderColor: "var(--tq-borda)" }} />
            <ItemDoMenu icone={<FundoMiniatura />} rotulo="Alterar plano de fundo" aoClicar={() => setVista("fundo")} />
            <ItemDoMenu icone={<IconeEtiqueta />} rotulo="Etiquetas" aoClicar={(el) => setEtiquetas(el)} />
            <ItemDoMenu icone={<IconeMembro />} rotulo="Membros" aoClicar={() => setVista("membros")} />
            <ItemDoMenu icone={<IconeLua />} rotulo="Tema" aoClicar={() => setVista("tema")} />
          </ul>
        )}
        {vista === "sobre" && <Sobre />}
        {vista === "atividade" && <AtividadeDoQuadro />}
        {vista === "arquivados" && <Arquivados />}
        {vista === "fundo" && <Fundos />}
        {vista === "membros" && <Membros />}
        {vista === "tema" && (
          <div className="grid gap-1">
            {(
              [
                ["claro", "Claro"],
                ["escuro", "Escuro"],
                ["sistema", "Corresponder ao tema do sistema"],
              ] as const
            ).map(([valor, rotulo]) => (
              <label key={valor} className="flex cursor-pointer items-center gap-3 rounded-[3px] px-2 py-2 hover:bg-[var(--tq-botao-hover)]">
                <input type="radio" name="tema" checked={tema === valor} onChange={() => aoTema(valor)} />
                {rotulo}
              </label>
            ))}
          </div>
        )}
      </div>
      {etiquetas && <BalaoEtiquetas ancora={etiquetas} aoFechar={() => setEtiquetas(null)} />}
    </aside>
  );
}

function FundoMiniatura() {
  const { quadro } = useQuadro();
  return <span className="block h-4 w-4 rounded-[3px]" style={{ background: fundoDoQuadro(quadro.cor) }} />;
}

function ItemDoMenu({ icone, rotulo, aoClicar }: { icone: React.ReactNode; rotulo: string; aoClicar: (el: HTMLElement) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={(e) => aoClicar(e.currentTarget)}
        className="flex w-full items-center gap-3 rounded-[3px] px-2 py-2 text-left hover:bg-[var(--tq-botao-hover)]"
      >
        <span className="flex w-5 justify-center">{icone}</span>
        {rotulo}
      </button>
    </li>
  );
}

function Sobre() {
  const { quadro, mudar, enviar } = useQuadro();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(quadro.descricao);
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 font-semibold">
        <IconeInfo /> Descrição
      </h3>
      {editando ? (
        <>
          <textarea autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} rows={8} className="tq-input resize-y" />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="tq-botao tq-botao-azul"
              onClick={() => {
                mudar((q) => ({ ...q, descricao: texto }));
                enviar(() => atualizarQuadro(quadro.id, { descricao: texto }));
                setEditando(false);
              }}
            >
              Salvar
            </button>
            <button type="button" className="tq-botao tq-botao-fantasma" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </div>
        </>
      ) : quadro.descricao ? (
        <div className="cursor-pointer" onClick={() => setEditando(true)}>
          <Markdown texto={quadro.descricao} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEditando(true)}
          className="block min-h-16 w-full rounded-[3px] px-3 py-2 text-left"
          style={{ background: "var(--tq-botao)" }}
        >
          Adicione uma descrição para que seus colegas saibam do que se trata este quadro.
        </button>
      )}
    </section>
  );
}

function AtividadeDoQuadro() {
  const { quadro, abrirCartao } = useQuadro();
  const [atividades, setAtividades] = useState<AtividadeDados[] | null>(null);
  const [soComentarios, setSoComentarios] = useState(false);
  useEffect(() => {
    let vivo = true;
    atividadesDoQuadro(quadro.id).then((a) => vivo && setAtividades(a));
    return () => {
      vivo = false;
    };
  }, [quadro]);
  const visiveis = (atividades ?? []).filter((a) => !soComentarios || a.tipo === "comentario");
  return (
    <>
      <div className="mb-3 flex gap-2">
        <button type="button" className={`tq-botao ${!soComentarios ? "tq-botao-azul" : ""}`} onClick={() => setSoComentarios(false)}>
          Todos
        </button>
        <button type="button" className={`tq-botao ${soComentarios ? "tq-botao-azul" : ""}`} onClick={() => setSoComentarios(true)}>
          Comentários
        </button>
      </div>
      {atividades === null && <p style={{ color: "var(--tq-texto-sutil)" }}>Carregando…</p>}
      <ul className="grid gap-3">
        {visiveis.map((a) => (
          <li key={a.id} className="flex gap-2">
            <Avatar nome={a.autor} tamanho={32} />
            <div className="min-w-0 flex-1">
              <p className="break-words">
                <strong className="font-semibold">{a.autor}</strong>{" "}
                {a.tipo === "comentario" ? "comentou em " : `${a.texto.replace(/este cartão/, "")} `}
                {a.cartao && (
                  <button type="button" className="underline" style={{ color: "var(--tq-link)" }} onClick={() => abrirCartao(a.cartao!.id)}>
                    {a.cartao.titulo}
                  </button>
                )}
              </p>
              {a.tipo === "comentario" && (
                <div className="mt-1 rounded-lg px-3 py-2" style={{ background: "var(--tq-cartao)", boxShadow: "var(--tq-sombra)" }}>
                  <Markdown texto={a.texto} />
                </div>
              )}
              <p className="text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                {dataCompleta(new Date(a.criadoEm))}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Arquivados() {
  const { quadro, mudar, enviar, abrirCartao, arquivadosCarregados, carregarArquivados } = useQuadro();
  useEffect(() => {
    if (!arquivadosCarregados) void carregarArquivados();
  }, [arquivadosCarregados, carregarArquivados]);
  const [tipo, setTipo] = useState<"cartoes" | "listas">("cartoes");
  const [busca, setBusca] = useState("");
  // milhares de arquivados: mostra de 100 em 100
  const [limite, setLimite] = useState(100);
  const [excluindo, setExcluindo] = useState<{ el: HTMLElement; id: string; lista: boolean } | null>(null);
  const termo = busca.trim().toLowerCase();
  const cartoes = quadro.listas.flatMap((l) => l.cartoes.filter((c) => c.arquivado).map((c) => ({ ...c, lista: l.nome })));
  const listas = quadro.listas.filter((l) => l.arquivada);

  return (
    <>
      <div className="flex gap-2">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar arquivo…" className="tq-input flex-1" />
        <button type="button" className="tq-botao shrink-0" onClick={() => setTipo(tipo === "cartoes" ? "listas" : "cartoes")}>
          {tipo === "cartoes" ? "Alternar p/ listas" : "Alternar p/ cartões"}
        </button>
      </div>
      {tipo === "cartoes" ? (
        <ul className="mt-3 grid gap-3">
          {cartoes
            .filter((c) => c.titulo.toLowerCase().includes(termo))
            .slice(0, limite)
            .map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => abrirCartao(c.id)}
                  className="block w-full rounded-lg px-3 py-2 text-left"
                  style={{ background: "var(--tq-cartao)", boxShadow: "var(--tq-sombra)" }}
                >
                  {c.titulo}
                  <span className="mt-1 flex items-center gap-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                    <IconeArquivo tamanho={12} /> Arquivado · {c.lista}
                  </span>
                </button>
                <p className="mt-1 flex gap-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                  <button
                    type="button"
                    className="underline"
                    onClick={() => {
                      mudar((q) => comCartao(q, c.id, (x) => ({ ...x, arquivado: false })));
                      enviar(() => atualizarCartao(c.id, { arquivado: false }));
                    }}
                  >
                    Restaurar
                  </button>
                  •
                  <button type="button" className="underline" onClick={(e) => setExcluindo({ el: e.currentTarget, id: c.id, lista: false })}>
                    Excluir
                  </button>
                </p>
              </li>
            ))}
          {cartoes.filter((c) => c.titulo.toLowerCase().includes(termo)).length > limite && (
            <button type="button" className="tq-botao w-full justify-center" onClick={() => setLimite(limite + 100)}>
              Mostrar mais
            </button>
          )}
          {cartoes.length === 0 && (
            <p style={{ color: "var(--tq-texto-sutil)" }}>{arquivadosCarregados ? "Nenhum cartão arquivado." : "Carregando…"}</p>
          )}
        </ul>
      ) : (
        <ul className="mt-3 grid gap-2">
          {listas
            .filter((l) => l.nome.toLowerCase().includes(termo))
            .map((l) => (
              <li key={l.id} className="flex items-center gap-2 rounded-[3px] px-2 py-1.5" style={{ background: "var(--tq-botao)" }}>
                <span className="flex-1 truncate">{l.nome}</span>
                <button
                  type="button"
                  className="tq-botao"
                  onClick={() => {
                    mudar((q) => comLista(q, l.id, (x) => ({ ...x, arquivada: false })));
                    enviar(() => atualizarLista(l.id, { arquivada: false }));
                  }}
                >
                  Restaurar
                </button>
                <button type="button" className="tq-botao" onClick={(e) => setExcluindo({ el: e.currentTarget, id: l.id, lista: true })}>
                  Excluir
                </button>
              </li>
            ))}
          {listas.length === 0 && <p style={{ color: "var(--tq-texto-sutil)" }}>Nenhuma lista arquivada.</p>}
        </ul>
      )}
      {excluindo && (
        <Popover ancora={excluindo.el} titulo={excluindo.lista ? "Excluir lista?" : "Excluir cartão?"} aoFechar={() => setExcluindo(null)}>
          <p className="mb-3">
            {excluindo.lista
              ? "A lista e todos os cartões dela serão excluídos. Não há como desfazer."
              : "Todas as ações serão removidas do feed de atividades e você não poderá reabrir o cartão. Não há como desfazer."}
          </p>
          <button
            type="button"
            className="tq-botao tq-botao-perigo w-full justify-center"
            onClick={() => {
              const { id, lista } = excluindo;
              if (lista) {
                mudar((q) => ({ ...q, listas: q.listas.filter((l) => l.id !== id) }));
                enviar(() => excluirLista(id));
              } else {
                mudar((q) => ({ ...q, listas: q.listas.map((l) => ({ ...l, cartoes: l.cartoes.filter((c) => c.id !== id) })) }));
                enviar(() => excluirCartao(id));
              }
              setExcluindo(null);
            }}
          >
            Excluir
          </button>
        </Popover>
      )}
    </>
  );
}

function Fundos() {
  const { quadro, mudar, enviar } = useQuadro();
  const escolher = (cor: string) => {
    mudar((q) => ({ ...q, cor }));
    enviar(() => atualizarQuadro(quadro.id, { cor }));
  };
  const bloco = (cor: string, titulo: string) => (
    <button
      key={cor}
      type="button"
      title={titulo}
      onClick={() => escolher(cor)}
      className="h-24 rounded-lg"
      style={{ background: fundoDoQuadro(cor), outline: quadro.cor === cor ? "3px solid var(--tq-foco)" : undefined, outlineOffset: 2 }}
    />
  );
  return (
    <>
      <p className="mb-2 flex items-center gap-2 font-semibold">
        <IconePaleta /> Degradês
      </p>
      <div className="grid grid-cols-2 gap-2">{Object.entries(FUNDOS).map(([chave, f]) => bloco(chave, f.nome))}</div>
      <p className="mt-4 mb-2 font-semibold">Cores</p>
      <div className="grid grid-cols-3 gap-2">{CORES_SOLIDAS.map((c) => bloco(c, c))}</div>
    </>
  );
}

function Membros() {
  const { quadro, mudar, enviar } = useQuadro();
  const [nome, setNome] = useState("");
  return (
    <>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nome.trim()) return;
          enviar(() => criarMembro(quadro.id, nome.trim()));
          setNome("");
        }}
      >
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do membro" className="tq-input flex-1" />
        <button className="tq-botao tq-botao-azul">Adicionar</button>
      </form>
      <p className="mt-2 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
        Membros são os nomes que aparecem nos cartões. Quem entra no quadro é quem tem acesso ao painel.
      </p>
      <ul className="mt-3 grid gap-1">
        {quadro.membros.map((m) => (
          <li key={m.id} className="flex items-center gap-2 rounded-[3px] px-2 py-1 hover:bg-[var(--tq-botao)]">
            <Avatar nome={m.nome} tamanho={32} />
            <span className="flex-1 truncate">{m.nome}</span>
            <button
              type="button"
              className="tq-botao"
              onClick={() => {
                mudar((q) => ({
                  ...q,
                  membros: q.membros.filter((x) => x.id !== m.id),
                  listas: q.listas.map((l) => ({ ...l, cartoes: l.cartoes.map((c) => ({ ...c, membroIds: c.membroIds.filter((x) => x !== m.id) })) })),
                }));
                enviar(() => excluirMembro(m.id));
              }}
            >
              Remover
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
