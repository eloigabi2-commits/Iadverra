"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  atividadesDoCartao,
  atualizarCartao,
  atualizarItem,
  comentar,
  criarItem,
  editarComentario,
  excluirAnexo,
  excluirCartao,
  excluirChecklist,
  excluirComentario,
  excluirItem,
  ingressarNoCartao,
  lerDetalhes,
  renomearAnexo,
  renomearChecklist,
  type AtividadeDados,
} from "@/app/painel/quadros/actions";
import { corDaEtiqueta, dataComHora, dataCompleta, situacaoDaEntrega } from "@/lib/quadro";
import { BalaoAnexo, BalaoCapa, BalaoChecklist, BalaoCopiar, BalaoDatas, BalaoEtiquetas, BalaoMembros, BalaoMover } from "./Baloes";
import { acharCartao, comCartao, useQuadro } from "./contexto";
import {
  IconeAnexo,
  IconeArquivo,
  IconeAtividade,
  IconeChecklist,
  IconeComentario,
  IconeCompartilhar,
  IconeCopiar,
  IconeDescricao,
  IconeEtiqueta,
  IconeImagem,
  IconeMais,
  IconeMembro,
  IconeMembroMais,
  IconeMover,
  IconePontos,
  IconeRelogio,
  IconeSetaBaixo,
  IconeX,
} from "./Icones";
import Markdown from "./Markdown";
import { Avatar, Checkbox, ChipEtiqueta, CirculoConcluido } from "./Pecas";
import Popover, { ItemMenu } from "./Popover";
import type { CartaoDados, ChecklistDados, DetalhesCartao } from "./tipos";
import { ehImagem, enviarArquivos, tamanhoLegivel, urlDoAnexo } from "./util";

type TipoBalao = "adicionar" | "etiquetas" | "datas" | "checklist" | "membros" | "anexo" | "capa" | "mover" | "copiar" | "menu" | "anexo-menu";
type Balao = { tipo: TipoBalao; el: HTMLElement; voltar?: boolean; anexoId?: string } | null;

export default function CartaoAberto({ cartaoId }: { cartaoId: string }) {
  const { quadro, mudar, enviar, escuro, abrirCartao, autor } = useQuadro();
  const achado = acharCartao(quadro, cartaoId);
  const router = useRouter();
  const [balao, setBalao] = useState<Balao>(null);
  const [arrastandoArquivo, setArrastandoArquivo] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const fechar = useCallback(() => abrirCartao(null), [abrirCartao]);
  const [detalhes, setDetalhes] = useState<DetalhesCartao | null>(null);
  const resumo = achado?.cartao;
  useEffect(() => {
    let vivo = true;
    lerDetalhes(cartaoId).then((d) => vivo && d && setDetalhes(d));
    return () => {
      vivo = false;
    };
  }, [cartaoId, resumo]);

  // muda os detalhes na hora e acerta os contadores da frente do cartão
  const mudarDetalhes = useCallback(
    (f: (d: DetalhesCartao) => DetalhesCartao) => {
      if (!detalhes) return;
      const novo = f(detalhes);
      const itens = novo.checklists.flatMap((k) => k.itens);
      setDetalhes(novo);
      mudar((q) =>
        comCartao(q, cartaoId, (c) => ({
          ...c,
          temDescricao: novo.descricao.trim().length > 0,
          anexos: novo.anexos.length,
          itens: itens.length,
          itensFeitos: itens.filter((i) => i.feito).length,
        })),
      );
    },
    [cartaoId, mudar, detalhes],
  );
  const fecharBalao = useCallback(() => setBalao(null), []);

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement;
      if (e.key === "Escape" && !["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName)) fechar();
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fechar]);

  const subir = useCallback(
    async (arquivos: File[]) => {
      if (!arquivos.length) return;
      const falhas = await enviarArquivos(cartaoId, arquivos);
      setErros(falhas);
      router.refresh();
    },
    [cartaoId, router],
  );

  // colar uma imagem (Ctrl+V) anexa ao cartão, como no Trello
  useEffect(() => {
    function colar(e: ClipboardEvent) {
      const alvo = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA"].includes(alvo.tagName)) return;
      const arquivos = Array.from(e.clipboardData?.files ?? []);
      if (arquivos.length) subir(arquivos);
    }
    window.addEventListener("paste", colar);
    return () => window.removeEventListener("paste", colar);
  }, [subir]);

  if (!achado) return null;
  const { cartao, lista } = achado;
  const capa = cartao.capaImagem ? cartao.capaAnexoId : null;
  const atualizar = (patch: Partial<CartaoDados>, servidor: Parameters<typeof atualizarCartao>[1]) => {
    mudar((q) => comCartao(q, cartaoId, (c) => ({ ...c, ...patch })));
    enviar(() => atualizarCartao(cartaoId, servidor));
  };
  const abrir = (tipo: TipoBalao, el: HTMLElement, voltar = false) => setBalao({ tipo, el, voltar });
  const voltarParaAdicionar = balao?.voltar ? () => setBalao({ tipo: "adicionar", el: balao.el }) : undefined;
  const etiquetas = quadro.etiquetas.filter((e) => cartao.etiquetaIds.includes(e.id));
  const membros = quadro.membros.filter((m) => cartao.membroIds.includes(m.id));
  const entrega = cartao.entrega ? new Date(cartao.entrega) : null;
  const inicio = cartao.inicio ? new Date(cartao.inicio) : null;
  const situacao = situacaoDaEntrega(entrega, cartao.concluido);
  const botaoRedondo = "flex h-8 w-8 items-center justify-center rounded-full bg-[#1f1f21cc] text-[#cecfd2] hover:bg-[#1f1f21]";

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto lg:overflow-hidden"
      style={{ background: "var(--tq-sobreposicao)" }}
      onMouseDown={(e) => e.target === e.currentTarget && fechar()}
    >
      <div
        role="dialog"
        aria-label={cartao.titulo}
        className="relative mx-auto my-3 flex w-[min(1080px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl lg:my-12 lg:h-[calc(100vh-96px)]"
        style={{ background: "var(--tq-modal)", boxShadow: "var(--tq-sombra-alta)" }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setArrastandoArquivo(true);
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setArrastandoArquivo(false);
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setArrastandoArquivo(false);
          subir(Array.from(e.dataTransfer.files));
        }}
      >
        {/* topo: capa ou faixa, com a lista, a capa, o menu e o fechar */}
        <div
          className="relative shrink-0"
          style={{
            height: capa ? 160 : cartao.capaCor ? 116 : 56,
            background: capa ? "var(--tq-botao-forte)" : cartao.capaCor ? corDaEtiqueta(cartao.capaCor, escuro) : undefined,
          }}
        >
          {capa && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/painel/anexos/${capa}`} alt="" className="h-full w-full object-contain" />
          )}
          <button
            type="button"
            onClick={(e) => abrir("mover", e.currentTarget)}
            className="absolute top-3 left-5 flex max-w-[60%] items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-sm font-semibold"
            style={{
              background: capa || cartao.capaCor ? "#1f1f21cc" : "var(--tq-botao)",
              color: capa || cartao.capaCor ? "#ffffff" : "var(--tq-texto)",
            }}
          >
            <span className="truncate">{lista.nome}</span>
            <IconeSetaBaixo />
          </button>
          <div className="absolute top-3 right-3 flex gap-2">
            <button type="button" title="Capa" onClick={(e) => abrir("capa", e.currentTarget)} className={botaoRedondo}>
              <IconeImagem />
            </button>
            <button type="button" title="Ações" onClick={(e) => abrir("menu", e.currentTarget)} className={botaoRedondo}>
              <IconePontos />
            </button>
            <button type="button" title="Fechar" onClick={fechar} className={botaoRedondo}>
              <IconeX />
            </button>
          </div>
        </div>

        {cartao.arquivado && (
          <div className="flex flex-wrap items-center gap-3 px-6 py-3" style={{ background: "var(--tq-breve-bg)", color: "var(--tq-breve-tx)" }}>
            <IconeArquivo />
            <span className="flex-1 font-medium">Este cartão está arquivado.</span>
            <button type="button" className="tq-botao" onClick={() => atualizar({ arquivado: false }, { arquivado: false })}>
              Enviar para o quadro
            </button>
            <BotaoExcluirCartao
              aoExcluir={() => {
                fechar();
                mudar((q) => ({ ...q, listas: q.listas.map((l) => ({ ...l, cartoes: l.cartoes.filter((c) => c.id !== cartaoId) })) }));
                enviar(() => excluirCartao(cartaoId));
              }}
            />
          </div>
        )}

        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_420px]">
          {/* coluna principal */}
          <div className="tq-rolagem min-h-0 overflow-y-auto px-6 pt-4 pb-8">
            <div className="flex items-start gap-3">
              <span className="mt-2.5">
                <CirculoConcluido concluido={cartao.concluido} tamanho={18} aoMudar={(v) => atualizar({ concluido: v }, { concluido: v })} />
              </span>
              <TituloEditavel
                valor={cartao.titulo}
                aoSalvar={(titulo) => atualizar({ titulo }, { titulo })}
              />
            </div>

            <div className="mt-3 ml-[30px] flex flex-wrap gap-2">
              <BotaoAcao icone={<IconeMais />} aoClicar={(el) => abrir("adicionar", el)}>
                Adicionar
              </BotaoAcao>
              <BotaoAcao icone={<IconeEtiqueta />} aoClicar={(el) => abrir("etiquetas", el)}>
                Etiquetas
              </BotaoAcao>
              <BotaoAcao icone={<IconeRelogio />} aoClicar={(el) => abrir("datas", el)}>
                Datas
              </BotaoAcao>
              <BotaoAcao icone={<IconeChecklist />} aoClicar={(el) => abrir("checklist", el)}>
                Checklist
              </BotaoAcao>
              <BotaoAcao icone={<IconeMembro />} aoClicar={(el) => abrir("membros", el)}>
                Membros
              </BotaoAcao>
              <BotaoAcao icone={<IconeAnexo />} aoClicar={(el) => abrir("anexo", el)}>
                Anexo
              </BotaoAcao>
            </div>

            {(membros.length > 0 || etiquetas.length > 0 || entrega || inicio) && (
              <div className="mt-5 ml-[30px] flex flex-wrap gap-x-6 gap-y-4">
                {membros.length > 0 && (
                  <section>
                    <h3 className="tq-titulo-secao mb-1.5">Membros</h3>
                    <div className="flex flex-wrap items-center gap-1">
                      {membros.map((m) => (
                        <Avatar key={m.id} nome={m.nome} tamanho={32} />
                      ))}
                      <button
                        type="button"
                        aria-label="Adicionar membro"
                        onClick={(e) => abrir("membros", e.currentTarget)}
                        className="flex h-8 w-8 items-center justify-center rounded-full"
                        style={{ background: "var(--tq-botao)" }}
                      >
                        <IconeMais />
                      </button>
                    </div>
                  </section>
                )}
                {etiquetas.length > 0 && (
                  <section className="min-w-0">
                    <h3 className="tq-titulo-secao mb-1.5">Etiquetas</h3>
                    <div className="flex flex-wrap items-center gap-1">
                      {etiquetas.map((e) => (
                        <button key={e.id} type="button" onClick={(ev) => abrir("etiquetas", ev.currentTarget)} className="max-w-full">
                          <ChipEtiqueta etiqueta={e} escuro={escuro} />
                        </button>
                      ))}
                      <button
                        type="button"
                        aria-label="Adicionar etiqueta"
                        onClick={(e) => abrir("etiquetas", e.currentTarget)}
                        className="flex h-8 w-8 items-center justify-center rounded-[3px]"
                        style={{ background: "var(--tq-botao)" }}
                      >
                        <IconeMais />
                      </button>
                    </div>
                  </section>
                )}
                {(entrega || inicio) && (
                  <section>
                    <h3 className="tq-titulo-secao mb-1.5">{entrega && inicio ? "Datas" : entrega ? "Data de entrega" : "Data de início"}</h3>
                    <div className="flex items-center gap-2">
                      {entrega && (
                        <Checkbox
                          marcado={cartao.concluido}
                          rotulo="Concluído"
                          aoMudar={(v) => atualizar({ concluido: v }, { concluido: v })}
                        />
                      )}
                      <button type="button" onClick={(e) => abrir("datas", e.currentTarget)} className="tq-botao">
                        {inicio && entrega
                          ? `${dataComHora(inicio).split(",")[0]} - ${dataComHora(entrega)}`
                          : dataComHora((entrega ?? inicio)!)}
                        {situacao && situacao !== null && (
                          <span
                            className="rounded-[3px] px-1 text-xs font-semibold"
                            style={{
                              background:
                                situacao === "concluido" ? "#1f845a" : situacao === "atrasado" ? "#c9372c" : "#f5cd47",
                              color: situacao === "hoje" ? "#172b4d" : "#fff",
                            }}
                          >
                            {situacao === "concluido" ? "Concluído" : situacao === "atrasado" ? "Em atraso" : "Vence em breve"}
                          </span>
                        )}
                        <IconeSetaBaixo />
                      </button>
                    </div>
                  </section>
                )}
              </div>
            )}

            {detalhes ? (
              <>
                <Descricao
                  valor={detalhes.descricao}
                  aoSalvar={(descricao) => {
                    mudarDetalhes((d) => ({ ...d, descricao }));
                    enviar(() => atualizarCartao(cartaoId, { descricao }));
                  }}
                />

                {(detalhes.anexos.length > 0 || erros.length > 0) && (
                  <Anexos
                    cartao={cartao}
                    anexos={detalhes.anexos}
                    erros={erros}
                    aoAdicionar={(el) => abrir("anexo", el)}
                    aoMenu={(el, anexoId) => setBalao({ tipo: "anexo-menu", el, anexoId })}
                  />
                )}

                {detalhes.checklists.map((k) => (
                  <Checklist key={k.id} checklist={k} mudarDetalhes={mudarDetalhes} />
                ))}
              </>
            ) : (
              <p className="mt-6 ml-8" style={{ color: "var(--tq-texto-sutil)" }}>
                Carregando…
              </p>
            )}
          </div>

          {/* comentários e atividade */}
          <div
            className="tq-rolagem min-h-0 overflow-y-auto border-t px-4 pt-4 pb-8 lg:border-t-0 lg:border-l"
            style={{ background: "var(--tq-modal-lado)", borderColor: "var(--tq-borda)" }}
          >
            <Atividades cartao={cartao} autor={autor} />
          </div>
        </div>

        {arrastandoArquivo && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl text-xl font-semibold"
            style={{ background: "#ffffffcc", color: "#172b4d" }}
          >
            Solte os arquivos para anexar.
          </div>
        )}
      </div>

      {balao?.tipo === "adicionar" && (
        <Popover ancora={balao.el} titulo="Adicionar ao cartão" aoFechar={fecharBalao}>
          <ItemMenu icone={<IconeEtiqueta />} descricao="Organize, categorize e priorize" aoClicar={() => abrir("etiquetas", balao.el, true)}>
            Etiquetas
          </ItemMenu>
          <ItemMenu icone={<IconeRelogio />} descricao="Datas de início, datas de entrega e lembretes" aoClicar={() => abrir("datas", balao.el, true)}>
            Datas
          </ItemMenu>
          <ItemMenu icone={<IconeChecklist />} descricao="Adicionar subtarefas" aoClicar={() => abrir("checklist", balao.el, true)}>
            Checklist
          </ItemMenu>
          <ItemMenu icone={<IconeMembro />} descricao="Atribuir membros" aoClicar={() => abrir("membros", balao.el, true)}>
            Membros
          </ItemMenu>
          <ItemMenu icone={<IconeAnexo />} descricao="Adicione arquivos e links" aoClicar={() => abrir("anexo", balao.el, true)}>
            Anexo
          </ItemMenu>
          <ItemMenu icone={<IconeImagem />} descricao="Cor ou imagem no topo do cartão" aoClicar={() => abrir("capa", balao.el, true)}>
            Capa
          </ItemMenu>
        </Popover>
      )}
      {balao?.tipo === "etiquetas" && <BalaoEtiquetas ancora={balao.el} aoFechar={fecharBalao} aoVoltar={voltarParaAdicionar} cartaoId={cartaoId} />}
      {balao?.tipo === "datas" && <BalaoDatas ancora={balao.el} aoFechar={fecharBalao} aoVoltar={voltarParaAdicionar} cartaoId={cartaoId} />}
      {balao?.tipo === "checklist" && <BalaoChecklist ancora={balao.el} aoFechar={fecharBalao} aoVoltar={voltarParaAdicionar} cartaoId={cartaoId} />}
      {balao?.tipo === "membros" && <BalaoMembros ancora={balao.el} aoFechar={fecharBalao} aoVoltar={voltarParaAdicionar} cartaoId={cartaoId} />}
      {balao?.tipo === "anexo" && <BalaoAnexo ancora={balao.el} aoFechar={fecharBalao} aoVoltar={voltarParaAdicionar} cartaoId={cartaoId} />}
      {balao?.tipo === "capa" && <BalaoCapa ancora={balao.el} aoFechar={fecharBalao} aoVoltar={voltarParaAdicionar} cartaoId={cartaoId} />}
      {balao?.tipo === "mover" && (
        <BalaoMover ancora={balao.el} aoFechar={fecharBalao} aoVoltar={balao.voltar ? () => setBalao({ tipo: "menu", el: balao.el }) : undefined} cartaoId={cartaoId} />
      )}
      {balao?.tipo === "copiar" && (
        <BalaoCopiar ancora={balao.el} aoFechar={fecharBalao} aoVoltar={balao.voltar ? () => setBalao({ tipo: "menu", el: balao.el }) : undefined} cartaoId={cartaoId} />
      )}
      {balao?.tipo === "menu" && (
        <Popover ancora={balao.el} titulo="Ações do cartão" aoFechar={fecharBalao} largura={240}>
          {!membros.some((m) => m.nome === autor) && (
            <ItemMenu
              icone={<IconeMembroMais />}
              aoClicar={() => {
                enviar(() => ingressarNoCartao(cartaoId));
                fecharBalao();
              }}
            >
              Ingressar
            </ItemMenu>
          )}
          <ItemMenu icone={<IconeMover />} aoClicar={() => abrir("mover", balao.el, true)}>
            Mover
          </ItemMenu>
          <ItemMenu icone={<IconeCopiar />} aoClicar={() => abrir("copiar", balao.el, true)}>
            Copiar
          </ItemMenu>
          <hr className="my-1" style={{ borderColor: "var(--tq-borda)" }} />
          <ItemMenu
            icone={<IconeCompartilhar />}
            aoClicar={() => {
              navigator.clipboard?.writeText(`${location.origin}${location.pathname}?c=${cartaoId}`);
              fecharBalao();
            }}
          >
            Copiar link do cartão
          </ItemMenu>
          {cartao.arquivado ? (
            <ItemMenu
              icone={<IconeArquivo />}
              aoClicar={() => {
                atualizar({ arquivado: false }, { arquivado: false });
                fecharBalao();
              }}
            >
              Enviar para o quadro
            </ItemMenu>
          ) : (
            <ItemMenu
              icone={<IconeArquivo />}
              aoClicar={() => {
                atualizar({ arquivado: true }, { arquivado: true });
                fecharBalao();
              }}
            >
              Arquivar
            </ItemMenu>
          )}
        </Popover>
      )}
      {balao?.tipo === "anexo-menu" && balao.anexoId && detalhes && (
        <MenuAnexo
          ancora={balao.el}
          cartao={cartao}
          anexos={detalhes.anexos}
          mudarDetalhes={mudarDetalhes}
          anexoId={balao.anexoId}
          aoFechar={fecharBalao}
          aoCapa={(id) => atualizar({ capaAnexoId: id, capaImagem: !!id, capaCor: null }, { capaAnexoId: id })}
        />
      )}
    </div>
  );
}

function BotaoAcao({ icone, children, aoClicar }: { icone: React.ReactNode; children: React.ReactNode; aoClicar: (el: HTMLElement) => void }) {
  return (
    <button
      type="button"
      onClick={(e) => aoClicar(e.currentTarget)}
      className="flex h-8 items-center gap-1.5 rounded-[3px] border px-2 text-sm font-medium hover:bg-[var(--tq-botao-hover)]"
      style={{ borderColor: "var(--tq-borda)", color: "var(--tq-texto-sutil)" }}
    >
      {icone}
      {children}
    </button>
  );
}

function BotaoExcluirCartao({ aoExcluir }: { aoExcluir: () => void }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" className="tq-botao tq-botao-perigo" onClick={(e) => setEl(e.currentTarget)}>
        Excluir
      </button>
      {el && (
        <Popover ancora={el} titulo="Excluir cartão?" aoFechar={() => setEl(null)}>
          <p className="mb-3">Todas as ações serão removidas do feed de atividades e você não poderá reabrir o cartão. Não há como desfazer.</p>
          <button type="button" className="tq-botao tq-botao-perigo w-full justify-center" onClick={aoExcluir}>
            Excluir
          </button>
        </Popover>
      )}
    </>
  );
}

function TituloEditavel({ valor, aoSalvar }: { valor: string; aoSalvar: (v: string) => void }) {
  const [texto, setTexto] = useState(valor);
  const [anterior, setAnterior] = useState(valor);
  if (valor !== anterior) {
    setAnterior(valor);
    setTexto(valor);
  }
  return (
    <textarea
      value={texto}
      rows={1}
      onChange={(e) => setTexto(e.target.value.replace(/\n/g, ""))}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === "Escape") {
          setTexto(valor);
          e.currentTarget.blur();
        }
      }}
      onBlur={() => {
        const limpo = texto.trim();
        if (limpo && limpo !== valor) aoSalvar(limpo);
        else setTexto(valor);
      }}
      ref={(el) => {
        if (el) {
          el.style.height = "auto";
          el.style.height = `${el.scrollHeight}px`;
        }
      }}
      className="min-w-0 flex-1 resize-none overflow-hidden rounded-[3px] bg-transparent px-1.5 py-1 text-2xl leading-8 font-semibold outline-none focus:bg-[var(--tq-input)] focus:shadow-[inset_0_0_0_2px_var(--tq-foco)]"
      style={{ color: "var(--tq-texto)" }}
    />
  );
}

function Descricao({ valor, aoSalvar }: { valor: string; aoSalvar: (v: string) => void }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor);
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center gap-3">
        <IconeDescricao tamanho={20} />
        <h3 className="flex-1 text-base font-semibold">Descrição</h3>
        {!editando && valor && (
          <button
            type="button"
            className="tq-botao"
            onClick={() => {
              setTexto(valor);
              setEditando(true);
            }}
          >
            Editar
          </button>
        )}
      </div>
      <div className="ml-8">
        {editando ? (
          <>
            <textarea
              autoFocus
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setEditando(false);
                }
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  aoSalvar(texto);
                  setEditando(false);
                }
              }}
              rows={Math.min(24, Math.max(8, texto.split("\n").length + 2))}
              placeholder="Adicione uma descrição mais detalhada… (aceita **negrito**, _itálico_, listas e links)"
              className="tq-input resize-y"
            />
            <p className="mt-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
              Não guarde senhas aqui: a descrição fica visível para toda a supervisão.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="tq-botao tq-botao-azul"
                onClick={() => {
                  aoSalvar(texto);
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
        ) : valor ? (
          <div className="cursor-pointer" onClick={(e) => (e.target as HTMLElement).tagName !== "A" && (setTexto(valor), setEditando(true))}>
            <Markdown texto={valor} />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTexto("");
              setEditando(true);
            }}
            className="block min-h-14 w-full rounded-[3px] px-3 py-2 text-left font-medium hover:bg-[var(--tq-botao-hover)]"
            style={{ background: "var(--tq-botao)", color: "var(--tq-texto)" }}
          >
            Adicione uma descrição mais detalhada…
          </button>
        )}
      </div>
    </section>
  );
}

function Anexos({
  cartao,
  anexos,
  erros,
  aoAdicionar,
  aoMenu,
}: {
  cartao: CartaoDados;
  anexos: DetalhesCartao["anexos"];
  erros: string[];
  aoAdicionar: (el: HTMLElement) => void;
  aoMenu: (el: HTMLElement, anexoId: string) => void;
}) {
  const [todos, setTodos] = useState(false);
  const lista = [...anexos].reverse();
  const visiveis = todos ? lista : lista.slice(0, 4);
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center gap-3">
        <IconeAnexo tamanho={20} />
        <h3 className="flex-1 text-base font-semibold">Anexos</h3>
        <button type="button" className="tq-botao" onClick={(e) => aoAdicionar(e.currentTarget)}>
          Adicionar
        </button>
      </div>
      <div className="ml-8">
        {erros.map((e) => (
          <p key={e} className="mb-1 text-sm" style={{ color: "var(--tq-perigo)" }}>
            {e}
          </p>
        ))}
        <ul className="grid gap-2">
          {visiveis.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-[3px] p-1 hover:bg-[var(--tq-botao)]">
              <a
                href={urlDoAnexo(a)}
                target="_blank"
                rel="noreferrer"
                className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[3px] text-xs font-bold"
                style={{ background: "var(--tq-botao-forte)", color: "var(--tq-texto-sutil)" }}
              >
                {ehImagem(a) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urlDoAnexo(a)} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : a.mime === "text/uri-list" ? (
                  "LINK"
                ) : (
                  (a.nome.split(".").pop() ?? "").slice(0, 4).toUpperCase() || "ARQ"
                )}
              </a>
              <div className="min-w-0 flex-1">
                <a href={urlDoAnexo(a)} target="_blank" rel="noreferrer" className="block truncate font-semibold hover:underline">
                  {a.nome}
                </a>
                <p className="text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                  Adicionado {dataCompleta(new Date(a.criadoEm))}
                  {!a.link && a.tamanho > 0 && ` · ${tamanhoLegivel(a.tamanho)}`}
                  {a.link && a.mime !== "text/uri-list" && " · no Trello"}
                  {a.id === cartao.capaAnexoId && " · Capa"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Ações do anexo"
                onClick={(e) => aoMenu(e.currentTarget, a.id)}
                className="rounded-[3px] p-2 hover:bg-[var(--tq-botao-hover)]"
              >
                <IconePontos />
              </button>
            </li>
          ))}
        </ul>
        {lista.length > 4 && (
          <button type="button" className="tq-botao mt-2" onClick={() => setTodos(!todos)}>
            {todos ? "Mostrar menos anexos" : `Ver todos os anexos (${lista.length - 4} ocultos)`}
          </button>
        )}
      </div>
    </section>
  );
}

function MenuAnexo({
  ancora,
  cartao,
  anexos,
  mudarDetalhes,
  anexoId,
  aoFechar,
  aoCapa,
}: {
  ancora: HTMLElement;
  cartao: CartaoDados;
  anexos: DetalhesCartao["anexos"];
  mudarDetalhes: (f: (d: DetalhesCartao) => DetalhesCartao) => void;
  anexoId: string;
  aoFechar: () => void;
  aoCapa: (id: string | null) => void;
}) {
  const { mudar, enviar } = useQuadro();
  const [modo, setModo] = useState<"menu" | "editar" | "excluir">("menu");
  const anexo = anexos.find((a) => a.id === anexoId);
  const [nome, setNome] = useState(anexo?.nome ?? "");
  if (!anexo) return null;

  if (modo === "editar") {
    return (
      <Popover ancora={ancora} titulo="Editar anexo" aoFechar={aoFechar} aoVoltar={() => setModo("menu")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mudarDetalhes((d) => ({ ...d, anexos: d.anexos.map((a) => (a.id === anexoId ? { ...a, nome } : a)) }));
            enviar(() => renomearAnexo(anexoId, nome));
            aoFechar();
          }}
        >
          <label className="tq-titulo-secao">Nome do arquivo</label>
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} className="tq-input mt-1" />
          <button className="tq-botao tq-botao-azul mt-3">Salvar</button>
        </form>
      </Popover>
    );
  }
  if (modo === "excluir") {
    return (
      <Popover ancora={ancora} titulo="Excluir anexo?" aoFechar={aoFechar} aoVoltar={() => setModo("menu")}>
        <p className="mb-3">Excluir um anexo é permanente. Não há como desfazer.</p>
        <button
          type="button"
          className="tq-botao tq-botao-perigo w-full justify-center"
          onClick={() => {
            mudarDetalhes((d) => ({ ...d, anexos: d.anexos.filter((a) => a.id !== anexoId) }));
            if (cartao.capaAnexoId === anexoId) {
              mudar((q) => comCartao(q, cartao.id, (c) => ({ ...c, capaAnexoId: null, capaImagem: false })));
            }
            enviar(() => excluirAnexo(anexoId));
            aoFechar();
          }}
        >
          Excluir anexo
        </button>
      </Popover>
    );
  }
  return (
    <Popover ancora={ancora} titulo={anexo.nome} aoFechar={aoFechar} largura={240}>
      <ItemMenu aoClicar={() => setModo("editar")}>Editar</ItemMenu>
      <ItemMenu
        aoClicar={() => {
          window.open(urlDoAnexo(anexo, true), "_blank");
          aoFechar();
        }}
      >
        Baixar
      </ItemMenu>
      {ehImagem(anexo) && (
        <ItemMenu
          aoClicar={() => {
            aoCapa(cartao.capaAnexoId === anexo.id ? null : anexo.id);
            aoFechar();
          }}
        >
          {cartao.capaAnexoId === anexo.id ? "Remover capa" : "Tornar capa"}
        </ItemMenu>
      )}
      <ItemMenu perigo aoClicar={() => setModo("excluir")}>
        Excluir
      </ItemMenu>
    </Popover>
  );
}

function Checklist({
  checklist,
  mudarDetalhes,
}: {
  checklist: ChecklistDados;
  mudarDetalhes: (f: (d: DetalhesCartao) => DetalhesCartao) => void;
}) {
  const { enviar } = useQuadro();
  const [ocultarFeitos, setOcultarFeitos] = useState(false);
  const [editandoNome, setEditandoNome] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const [novo, setNovo] = useState("");
  const [excluindo, setExcluindo] = useState<HTMLElement | null>(null);
  const feitos = checklist.itens.filter((i) => i.feito).length;
  const total = checklist.itens.length;
  const pct = total ? Math.round((feitos / total) * 100) : 0;
  const itens = ocultarFeitos ? checklist.itens.filter((i) => !i.feito) : checklist.itens;

  const mudarChecklist = (f: (k: ChecklistDados) => ChecklistDados) =>
    mudarDetalhes((d) => ({ ...d, checklists: d.checklists.map((k) => (k.id === checklist.id ? f(k) : k)) }));

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center gap-3">
        <IconeChecklist tamanho={20} />
        {editandoNome ? (
          <input
            autoFocus
            defaultValue={checklist.nome}
            className="tq-input flex-1"
            onBlur={(e) => {
              const nome = e.target.value.trim();
              setEditandoNome(false);
              if (nome && nome !== checklist.nome) {
                mudarChecklist((k) => ({ ...k, nome }));
                enviar(() => renomearChecklist(checklist.id, nome));
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                e.stopPropagation();
                setEditandoNome(false);
              }
            }}
          />
        ) : (
          <h3 className="flex-1 cursor-pointer text-base font-semibold" onClick={() => setEditandoNome(true)}>
            {checklist.nome}
          </h3>
        )}
        {feitos > 0 && (
          <button type="button" className="tq-botao" onClick={() => setOcultarFeitos(!ocultarFeitos)}>
            {ocultarFeitos ? `Mostrar itens marcados (${feitos})` : "Ocultar itens marcados"}
          </button>
        )}
        <button type="button" className="tq-botao" onClick={(e) => setExcluindo(e.currentTarget)}>
          Excluir
        </button>
      </div>
      <div className="flex items-center gap-3">
        <span className="w-8 text-right text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
          {pct}%
        </span>
        <div className="h-2 flex-1 overflow-hidden rounded" style={{ background: "var(--tq-progresso-fundo)" }}>
          <div
            className="h-full rounded transition-all"
            style={{ width: `${pct}%`, background: pct === 100 ? "#22a06b" : "var(--tq-progresso)" }}
          />
        </div>
      </div>
      <ul className="mt-2">
        {itens.map((item) => (
          <ItemChecklist
            key={item.id}
            nome={item.nome}
            feito={item.feito}
            aoMarcar={(feito) => {
              mudarChecklist((k) => ({ ...k, itens: k.itens.map((i) => (i.id === item.id ? { ...i, feito } : i)) }));
              enviar(() => atualizarItem(item.id, { feito }));
            }}
            aoRenomear={(nome) => {
              mudarChecklist((k) => ({ ...k, itens: k.itens.map((i) => (i.id === item.id ? { ...i, nome } : i)) }));
              enviar(() => atualizarItem(item.id, { nome }));
            }}
            aoExcluir={() => {
              mudarChecklist((k) => ({ ...k, itens: k.itens.filter((i) => i.id !== item.id) }));
              enviar(() => excluirItem(item.id));
            }}
          />
        ))}
      </ul>
      <div className="mt-2 ml-10">
        {adicionando ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const nome = novo.trim();
              if (!nome) return;
              mudarChecklist((k) => ({ ...k, itens: [...k.itens, { id: `novo-${Date.now()}`, nome, feito: false, pos: Infinity }] }));
              enviar(() => criarItem(checklist.id, nome));
              setNovo("");
            }}
          >
            <textarea
              autoFocus
              value={novo}
              onChange={(e) => setNovo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setAdicionando(false);
                }
              }}
              rows={2}
              placeholder="Adicionar um item"
              className="tq-input resize-none"
            />
            <div className="mt-2 flex gap-2">
              <button className="tq-botao tq-botao-azul">Adicionar</button>
              <button type="button" className="tq-botao tq-botao-fantasma" onClick={() => setAdicionando(false)}>
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="tq-botao" onClick={() => setAdicionando(true)}>
            Adicionar um item
          </button>
        )}
      </div>
      {excluindo && (
        <Popover ancora={excluindo} titulo={`Excluir ${checklist.nome}?`} aoFechar={() => setExcluindo(null)}>
          <p className="mb-3">Excluir uma checklist é permanente e não há como recuperá-la.</p>
          <button
            type="button"
            className="tq-botao tq-botao-perigo w-full justify-center"
            onClick={() => {
              mudarDetalhes((d) => ({ ...d, checklists: d.checklists.filter((k) => k.id !== checklist.id) }));
              enviar(() => excluirChecklist(checklist.id));
              setExcluindo(null);
            }}
          >
            Excluir checklist
          </button>
        </Popover>
      )}
    </section>
  );
}

function ItemChecklist({
  nome,
  feito,
  aoMarcar,
  aoRenomear,
  aoExcluir,
}: {
  nome: string;
  feito: boolean;
  aoMarcar: (v: boolean) => void;
  aoRenomear: (v: string) => void;
  aoExcluir: () => void;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(nome);
  return (
    <li className="group flex items-start gap-3 rounded-[3px] py-1.5 pr-1 pl-2 hover:bg-[var(--tq-botao)]">
      <span className="mt-0.5 ml-[2px]">
        <Checkbox marcado={feito} aoMudar={aoMarcar} rotulo={nome} />
      </span>
      {editando ? (
        <div className="flex-1">
          <textarea
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (texto.trim()) aoRenomear(texto.trim());
                setEditando(false);
              }
              if (e.key === "Escape") {
                e.stopPropagation();
                setEditando(false);
              }
            }}
            rows={2}
            className="tq-input resize-none"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="tq-botao tq-botao-azul"
              onClick={() => {
                if (texto.trim()) aoRenomear(texto.trim());
                setEditando(false);
              }}
            >
              Salvar
            </button>
            <button type="button" className="tq-botao tq-botao-fantasma" onClick={() => setEditando(false)}>
              Cancelar
            </button>
            <button type="button" className="tq-botao tq-botao-fantasma ml-auto" onClick={aoExcluir}>
              Excluir
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setTexto(nome);
            setEditando(true);
          }}
          className={`flex-1 text-left break-words ${feito ? "line-through" : ""}`}
          style={{ color: feito ? "var(--tq-texto-sutil)" : "var(--tq-texto)" }}
        >
          {nome}
        </button>
      )}
    </li>
  );
}

function Atividades({ cartao, autor }: { cartao: CartaoDados; autor: string }) {
  const { enviar } = useQuadro();
  const [detalhes, setDetalhes] = useState(false);
  const [atividades, setAtividades] = useState<AtividadeDados[] | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const [comentario, setComentario] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const [textoEdicao, setTextoEdicao] = useState("");

  // o cartão muda a cada ação (inclusive comentários): recarrega o histórico junto
  useEffect(() => {
    let vivo = true;
    atividadesDoCartao(cartao.id).then((a) => vivo && setAtividades(a));
    return () => {
      vivo = false;
    };
  }, [cartao]);

  const visiveis = (atividades ?? []).filter((a) => detalhes || a.tipo === "comentario" || a.texto.startsWith("adicionou este cartão"));

  function salvarComentario() {
    const texto = comentario.trim();
    if (!texto) return;
    setAtividades((a) => [
      { id: `novo-${Date.now()}`, tipo: "comentario", texto, autor, criadoEm: new Date().toISOString(), editado: false, cartao: null },
      ...(a ?? []),
    ]);
    enviar(() => comentar(cartao.id, texto));
    setComentario("");
    setEscrevendo(false);
  }

  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <IconeComentario tamanho={20} />
        <h3 className="flex-1 font-semibold">Comentários e atividade</h3>
        <button type="button" className="tq-botao" onClick={() => setDetalhes(!detalhes)}>
          {detalhes ? "Ocultar Detalhes" : "Mostrar Detalhes"}
        </button>
      </div>

      {escrevendo ? (
        <div className="mb-4">
          <textarea
            autoFocus
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) salvarComentario();
              if (e.key === "Escape") {
                e.stopPropagation();
                setEscrevendo(false);
              }
            }}
            rows={4}
            placeholder="Escrever um comentário…"
            className="tq-input resize-y"
          />
          <div className="mt-2 flex gap-2">
            <button type="button" className="tq-botao tq-botao-azul" disabled={!comentario.trim()} onClick={salvarComentario}>
              Salvar
            </button>
            <button type="button" className="tq-botao tq-botao-fantasma" onClick={() => setEscrevendo(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEscrevendo(true)}
          className="mb-4 block w-full rounded-lg px-3 py-2 text-left hover:bg-[var(--tq-cartao-hover)]"
          style={{ background: "var(--tq-input)", boxShadow: "var(--tq-sombra)", color: "var(--tq-texto-sutil)" }}
        >
          Escrever um comentário…
        </button>
      )}

      {atividades === null && <p style={{ color: "var(--tq-texto-sutil)" }}>Carregando…</p>}
      <ul className="grid gap-4">
        {visiveis.map((a) => (
          <li key={a.id} className="flex gap-2">
            <Avatar nome={a.autor} tamanho={32} />
            <div className="min-w-0 flex-1">
              {a.tipo === "comentario" ? (
                <>
                  <p>
                    <strong className="font-semibold">{a.autor}</strong>{" "}
                    <span className="text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                      {dataCompleta(new Date(a.criadoEm))}
                      {a.editado && " (editado)"}
                    </span>
                  </p>
                  {editando === a.id ? (
                    <div className="mt-1">
                      <textarea
                        autoFocus
                        value={textoEdicao}
                        onChange={(e) => setTextoEdicao(e.target.value)}
                        rows={3}
                        className="tq-input resize-y"
                      />
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          className="tq-botao tq-botao-azul"
                          onClick={() => {
                            const texto = textoEdicao.trim();
                            if (!texto) return;
                            setAtividades((l) => (l ?? []).map((x) => (x.id === a.id ? { ...x, texto, editado: true } : x)));
                            enviar(() => editarComentario(a.id, texto));
                            setEditando(null);
                          }}
                        >
                          Salvar
                        </button>
                        <button type="button" className="tq-botao tq-botao-fantasma" onClick={() => setEditando(null)}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 rounded-lg px-3 py-2" style={{ background: "var(--tq-cartao)", boxShadow: "var(--tq-sombra)" }}>
                      <Markdown texto={a.texto} />
                    </div>
                  )}
                  {a.autor === autor && editando !== a.id && (
                    <p className="mt-1 flex gap-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setEditando(a.id);
                          setTextoEdicao(a.texto);
                        }}
                      >
                        Editar
                      </button>
                      •
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setAtividades((l) => (l ?? []).filter((x) => x.id !== a.id));
                          enviar(() => excluirComentario(a.id));
                        }}
                      >
                        Excluir
                      </button>
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p>
                    <strong className="font-semibold">{a.autor}</strong> {a.texto}
                  </p>
                  <p className="text-xs underline" style={{ color: "var(--tq-link)" }}>
                    {dataCompleta(new Date(a.criadoEm))}
                  </p>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {atividades !== null && visiveis.length === 0 && (
        <p className="flex items-center gap-2" style={{ color: "var(--tq-texto-sutil)" }}>
          <IconeAtividade /> Nenhuma atividade ainda.
        </p>
      )}
    </>
  );
}
