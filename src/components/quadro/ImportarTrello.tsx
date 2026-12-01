"use client";

import "./quadro.css";
import { useRef, useState } from "react";
import Link from "next/link";
import { converterQuadro, ehExportDoTrello, emLotes, type ImportQuadro } from "@/lib/trello-formato";
import { IconeGrade, IconeQuadro, IconeX } from "./Icones";
import { Checkbox } from "./Pecas";
import { useTemaEscuro } from "./preferencias";

type Etapa = "pronto" | "importando" | "feito" | "erro";

type Arquivo = {
  chave: string;
  nome: string;
  quadro: ImportQuadro;
  etapa: Etapa;
  mensagem: string;
  feito: number;
  total: number;
  quadroId: string | null;
  erro: string;
  // onde parar e recomeçar: lotes já gravados não são reenviados
  retomar: { cartoes: number; atividades: number; historico: string | null | undefined };
};

function contar(q: ImportQuadro) {
  const cartoesArq = q.cartoes.filter((c) => c.arquivado).length;
  const comentarios = q.atividades.filter((a) => a.tipo === "comentario").length;
  return {
    listas: q.estrutura.listas.length,
    listasArq: q.estrutura.listas.filter((l) => l.arquivada).length,
    cartoes: q.cartoes.length,
    cartoesArq,
    etiquetas: q.estrutura.etiquetas.length,
    membros: q.estrutura.membros.length,
    checklists: q.cartoes.reduce((s, c) => s + c.checklists.length, 0),
    anexos: q.cartoes.reduce((s, c) => s + c.anexos.length, 0),
    comentarios,
    historico: q.atividades.length - comentarios,
  };
}

const numero = (n: number) => n.toLocaleString("pt-BR");
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Envia um lote; se a conexão falhar, tenta de novo algumas vezes antes de desistir
async function enviar<T>(corpo: unknown): Promise<T> {
  let ultimoErro = "falha de conexão";
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    const resposta = await fetch("/api/painel/importar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    }).catch(() => null);
    if (resposta?.ok) return (await resposta.json()) as T;
    const json = resposta ? await resposta.json().catch(() => null) : null;
    ultimoErro = json?.erro ?? (resposta ? `servidor respondeu ${resposta.status}` : "sem conexão");
    if (resposta?.status === 401 || /inválid/.test(ultimoErro)) break;
    await espera(1500 * tentativa);
  }
  throw new Error(ultimoErro);
}

export default function ImportarTrello() {
  const [, , escuro] = useTemaEscuro();
  const [arquivos, setArquivos] = useState<Arquivo[]>([]);
  const [lendo, setLendo] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [arrastando, setArrastando] = useState(false);
  const [arquivados, setArquivados] = useState(true);
  const [atividades, setAtividades] = useState(true);
  const [chave, setChave] = useState("");
  const [token, setToken] = useState("");
  const [historicoCompleto, setHistoricoCompleto] = useState(true);
  const [baixar, setBaixar] = useState(false);
  const [avancado, setAvancado] = useState(false);
  const [rodando, setRodando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const temChave = chave.trim().length > 0 && token.trim().length > 0;

  function mudarArquivo(k: string, patch: Partial<Arquivo>) {
    setArquivos((lista) => lista.map((a) => (a.chave === k ? { ...a, ...patch } : a)));
  }

  async function ler(lista: File[]) {
    setLendo(true);
    const falhas: string[] = [];
    const novos: Arquivo[] = [];
    for (const f of lista) {
      try {
        const dados: unknown = JSON.parse(await f.text());
        if (!ehExportDoTrello(dados)) {
          falhas.push(`${f.name}: não parece um quadro exportado do Trello (menu do quadro > Imprimir, exportar e compartilhar > Exportar como JSON).`);
          continue;
        }
        const quadro = converterQuadro(dados);
        novos.push({
          chave: `${quadro.estrutura.trelloId}-${Date.now()}`,
          nome: f.name,
          quadro,
          etapa: "pronto",
          mensagem: "",
          feito: 0,
          total: 0,
          quadroId: null,
          erro: "",
          retomar: { cartoes: 0, atividades: 0, historico: undefined },
        });
      } catch {
        falhas.push(`${f.name}: o arquivo não é um JSON válido ou está incompleto.`);
      }
    }
    setArquivos((atuais) => [...atuais.filter((a) => !novos.some((n) => n.quadro.estrutura.trelloId === a.quadro.estrutura.trelloId)), ...novos]);
    setAvisos(falhas);
    setLendo(false);
  }

  async function importarUm(a: Arquivo) {
    const k = a.chave;
    const q = a.quadro;
    const listasFora = new Set(arquivados ? [] : q.estrutura.listas.filter((l) => l.arquivada).map((l) => l.trelloId));
    const estrutura = arquivados ? q.estrutura : { ...q.estrutura, listas: q.estrutura.listas.filter((l) => !l.arquivada) };
    const cartoes = q.cartoes.filter((c) => arquivados || (!c.arquivado && !listasFora.has(c.listaTrelloId)));
    const idsCartoes = new Set(cartoes.map((c) => c.trelloId));
    const acoes = atividades && !(temChave && historicoCompleto) ? q.atividades.filter((x) => idsCartoes.has(x.cartaoTrelloId)) : [];
    const retomar = { ...a.retomar };

    try {
      mudarArquivo(k, { etapa: "importando", erro: "", mensagem: "Criando quadro, listas e etiquetas…", feito: 0, total: 1 });
      const { quadroId } = await enviar<{ quadroId: string }>({ etapa: "estrutura", estrutura });
      mudarArquivo(k, { quadroId });

      // menos cartões por lote quando há muito texto: o tamanho manda
      const lotes = emLotes(cartoes, 250);
      for (let i = retomar.cartoes; i < lotes.length; i++) {
        const feitos = lotes.slice(0, i).reduce((s, l) => s + l.length, 0);
        mudarArquivo(k, { mensagem: `Cartões: ${numero(feitos)} de ${numero(cartoes.length)}`, feito: feitos, total: cartoes.length });
        await enviar({ etapa: "cartoes", quadroId, cartoes: lotes[i] });
        retomar.cartoes = i + 1;
        mudarArquivo(k, { retomar: { ...retomar } });
      }

      if (acoes.length) {
        const lotesAcoes = emLotes(acoes, 1000);
        for (let i = retomar.atividades; i < lotesAcoes.length; i++) {
          const feitos = lotesAcoes.slice(0, i).reduce((s, l) => s + l.length, 0);
          mudarArquivo(k, { mensagem: `Comentários e histórico: ${numero(feitos)} de ${numero(acoes.length)}`, feito: feitos, total: acoes.length });
          await enviar({ etapa: "atividades", quadroId, atividades: lotesAcoes[i] });
          retomar.atividades = i + 1;
          mudarArquivo(k, { retomar: { ...retomar } });
        }
      }

      if (atividades && temChave && historicoCompleto) {
        let antes = retomar.historico ?? null;
        let total = 0;
        do {
          mudarArquivo(k, { mensagem: `Todos os comentários e o histórico pelo Trello: ${numero(total)} até agora…`, feito: 0, total: 0 });
          const r = await enviar<{ importados: number; proximo: string | null }>({ etapa: "historico", quadroId, chave: chave.trim(), token: token.trim(), antes });
          total += r.importados;
          antes = r.proximo;
          retomar.historico = antes;
          mudarArquivo(k, { retomar: { ...retomar } });
        } while (antes);
      }

      if (temChave && baixar) {
        let restantes = Infinity;
        let baixados = 0;
        let inicial = 0;
        while (restantes > 0) {
          const r = await enviar<{ baixados: number; falhas: number; restantes: number }>({ etapa: "anexos", quadroId, chave: chave.trim(), token: token.trim() });
          baixados += r.baixados;
          restantes = r.restantes;
          if (!inicial) inicial = baixados + r.falhas + restantes;
          mudarArquivo(k, { mensagem: `Baixando anexos: ${numero(baixados)} de ${numero(inicial)}`, feito: inicial - restantes, total: inicial });
          if (r.baixados + r.falhas === 0) break;
        }
      }

      await enviar({ etapa: "fim" });
      mudarArquivo(k, { etapa: "feito", mensagem: `${numero(cartoes.length)} cartões importados.`, feito: 1, total: 1 });
    } catch (erro) {
      mudarArquivo(k, { etapa: "erro", erro: erro instanceof Error ? erro.message : "falha", mensagem: "" });
    }
  }

  async function importarTudo() {
    setRodando(true);
    for (const a of arquivos) if (a.etapa !== "feito") await importarUm(a);
    setRodando(false);
  }

  const totalCartoes = arquivos.reduce((s, a) => s + a.quadro.cartoes.length, 0);

  return (
    <div className="tq fixed inset-0 z-30 flex flex-col overflow-y-auto" data-escuro={escuro ? "1" : "0"} style={{ background: "var(--tq-pagina)" }}>
      <nav className="flex h-12 shrink-0 items-center gap-2 border-b px-2" style={{ background: "var(--tq-barra)", borderColor: "var(--tq-barra-borda)" }}>
        <Link href="/painel" title="Voltar ao painel" className="rounded-[3px] p-2 hover:bg-[var(--tq-botao-hover)]">
          <IconeGrade tamanho={20} />
        </Link>
        <Link href="/painel/quadros" className="flex items-center gap-1.5 rounded-[3px] px-2 py-1 font-bold hover:bg-[var(--tq-botao-hover)]">
          <span className="flex h-6 w-6 items-center justify-center rounded bg-[#0c66e4] text-white">
            <IconeQuadro />
          </span>
          Quadros
        </Link>
      </nav>

      <main className="mx-auto w-full max-w-[760px] px-4 py-8">
        <h1 className="text-2xl font-bold">Importar do Trello</h1>
        <p className="mt-2" style={{ color: "var(--tq-texto-sutil)" }}>
          Traz quadros inteiros do Trello, do jeito que estão lá: listas, cartões (inclusive os arquivados), etiquetas, membros, datas,
          checklists, capas, anexos, comentários e o histórico. Dá para importar vários quadros de uma vez, com milhares de cartões.
          Fotos e documentos que já foram transferidos para o armazenamento do app aparecem direto, sem depender do Trello.
        </p>

        <ol className="mt-5 grid gap-2 rounded-lg p-4 text-sm" style={{ background: "var(--tq-botao)" }}>
          <li>
            <strong>1.</strong> No Trello, abra o quadro e clique em <strong>⋯ (menu)</strong> &gt; <strong>Imprimir, exportar e compartilhar</strong> &gt;{" "}
            <strong>Exportar como JSON</strong>. Salve o arquivo.
          </li>
          <li>
            <strong>2.</strong> Repita para cada quadro que quiser trazer.
          </li>
          <li>
            <strong>3.</strong> Solte os arquivos aqui embaixo e clique em <strong>Importar</strong>. Pode importar de novo depois: o que já existe é
            atualizado, sem duplicar.
          </li>
        </ol>

        <button
          type="button"
          onClick={() => entrada.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            ler(Array.from(e.dataTransfer.files));
          }}
          disabled={rodando}
          className="mt-5 flex h-40 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed text-center"
          style={{
            borderColor: arrastando ? "var(--tq-foco)" : "var(--tq-borda)",
            background: arrastando ? "var(--tq-selecionado)" : "transparent",
          }}
        >
          <span className="font-semibold">{lendo ? "Lendo arquivos…" : "Solte aqui os arquivos .json do Trello"}</span>
          <span className="mt-1 text-sm" style={{ color: "var(--tq-texto-sutil)" }}>
            ou clique para escolher (pode escolher vários)
          </span>
        </button>
        <input
          ref={entrada}
          type="file"
          accept=".json,application/json"
          multiple
          className="hidden"
          onChange={(e) => {
            ler(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />

        {avisos.map((a) => (
          <p key={a} className="mt-2 text-sm" style={{ color: "var(--tq-perigo)" }}>
            {a}
          </p>
        ))}

        {arquivos.length > 0 && (
          <>
            <ul className="mt-6 grid gap-3">
              {arquivos.map((a) => {
                const n = contar(a.quadro);
                const pct = a.total ? Math.round((a.feito / a.total) * 100) : 0;
                return (
                  <li key={a.chave} className="rounded-lg p-4" style={{ background: "var(--tq-cartao)", boxShadow: "var(--tq-sombra)" }}>
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{a.quadro.estrutura.nome}</p>
                        <p className="truncate text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                          {a.nome}
                        </p>
                      </div>
                      {a.etapa === "pronto" && !rodando && (
                        <button
                          type="button"
                          aria-label="Tirar da lista"
                          onClick={() => setArquivos((l) => l.filter((x) => x.chave !== a.chave))}
                          className="rounded p-1 hover:bg-[var(--tq-botao-hover)]"
                        >
                          <IconeX />
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-sm" style={{ color: "var(--tq-texto-sutil)" }}>
                      {numero(n.cartoes)} cartões ({numero(n.cartoesArq)} arquivados) · {numero(n.listas)} listas · {numero(n.etiquetas)} etiquetas ·{" "}
                      {numero(n.membros)} membros · {numero(n.checklists)} checklists · {numero(n.anexos)} anexos · {numero(n.comentarios)} comentários
                    </p>
                    {a.etapa === "importando" && (
                      <div className="mt-3">
                        <div className="h-2 overflow-hidden rounded" style={{ background: "var(--tq-progresso-fundo)" }}>
                          <div
                            className={`h-full rounded transition-all ${a.total ? "" : "animate-pulse"}`}
                            style={{ width: a.total ? `${pct}%` : "100%", background: "var(--tq-progresso)" }}
                          />
                        </div>
                        <p className="mt-1 text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
                          {a.mensagem}
                        </p>
                      </div>
                    )}
                    {a.etapa === "feito" && (
                      <p className="mt-2 text-sm font-medium" style={{ color: "var(--tq-verde)" }}>
                        ✓ {a.mensagem}{" "}
                        {a.quadroId && (
                          <Link href={`/painel/quadros/${a.quadroId}`} className="underline" style={{ color: "var(--tq-link)" }}>
                            Abrir quadro
                          </Link>
                        )}
                      </p>
                    )}
                    {a.etapa === "erro" && (
                      <div className="mt-2 text-sm" style={{ color: "var(--tq-perigo)" }}>
                        Parou: {a.erro}.{" "}
                        <button type="button" disabled={rodando} onClick={() => importarUm(a)} className="underline">
                          Continuar de onde parou
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <section className="mt-6 grid gap-2">
              <Opcao marcado={arquivados} aoMudar={setArquivados} desativado={rodando}>
                Trazer também listas e cartões arquivados (ficam em “Itens arquivados”, como no Trello)
              </Opcao>
              <Opcao marcado={atividades} aoMudar={setAtividades} desativado={rodando}>
                Trazer comentários e histórico
              </Opcao>
              <button type="button" onClick={() => setAvancado(!avancado)} className="mt-1 text-left text-sm underline" style={{ color: "var(--tq-link)" }}>
                {avancado ? "Esconder" : "Mostrar"} opções com a chave do Trello (todos os comentários e baixar anexos)
              </button>
              {avancado && (
                <div className="grid gap-2 rounded-lg p-4" style={{ background: "var(--tq-botao)" }}>
                  <p className="text-sm" style={{ color: "var(--tq-texto-sutil)" }}>
                    O arquivo exportado só traz as últimas 1.000 ações de cada quadro e os anexos ficam como link do Trello. Com a chave e o token da
                    sua conta (em trello.com/power-ups/admin, crie uma Power-Up, gere a chave e depois o token), o app busca o histórico completo
                    e pode baixar os anexos. A chave e o token não ficam guardados: valem só para esta importação.
                  </p>
                  <input value={chave} onChange={(e) => setChave(e.target.value)} placeholder="Chave da API" autoComplete="off" className="tq-input" />
                  <input
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Token"
                    type="password"
                    autoComplete="off"
                    className="tq-input"
                  />
                  <Opcao marcado={historicoCompleto} aoMudar={setHistoricoCompleto} desativado={!temChave || rodando}>
                    Buscar todos os comentários e o histórico pela API
                  </Opcao>
                  <Opcao marcado={baixar} aoMudar={setBaixar} desativado={!temChave || rodando}>
                    Baixar os anexos para o app (guardados no Cloudflare R2). Os que já foram transferidos antes são reaproveitados
                  </Opcao>
                </div>
              )}
            </section>

            <button
              type="button"
              disabled={rodando || arquivos.every((a) => a.etapa === "feito")}
              onClick={importarTudo}
              className="tq-botao tq-botao-azul mt-6 w-full justify-center py-3 text-base disabled:opacity-50"
            >
              {rodando ? "Importando… não feche esta página" : `Importar ${numero(totalCartoes)} cartões de ${arquivos.length} quadro(s)`}
            </button>
            <p className="mt-2 text-center text-xs" style={{ color: "var(--tq-texto-sutil)" }}>
              Linhas com “senha” nas descrições e nos comentários não são importadas.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

function Opcao({ marcado, aoMudar, desativado, children }: { marcado: boolean; aoMudar: (v: boolean) => void; desativado?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex items-start gap-2 text-sm ${desativado ? "opacity-50" : ""}`}>
      <span className="mt-0.5">
        <Checkbox marcado={marcado} aoMudar={(v) => !desativado && aoMudar(v)} />
      </span>
      <span className="cursor-pointer" onClick={() => !desativado && aoMudar(!marcado)}>
        {children}
      </span>
    </div>
  );
}
