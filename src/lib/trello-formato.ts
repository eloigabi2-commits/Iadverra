// Converte o JSON exportado do Trello ("Exportar como JSON") para o formato da
// importação. Sem banco nem rede: roda no navegador (tela de importação) e no
// script scripts/import-trello.ts.
import { COR_ETIQUETA_PADRAO, CORES_CAPA, CORES_ETIQUETA, semSenhas } from "./quadro";

export type ImportEstrutura = {
  trelloId: string;
  nome: string;
  descricao: string;
  cor: string;
  etiquetas: { trelloId: string; nome: string; cor: string }[];
  membros: { trelloId: string; nome: string }[];
  listas: { trelloId: string; nome: string; pos: number; arquivada: boolean; cor: string | null }[];
};

export type ImportCartao = {
  trelloId: string;
  listaTrelloId: string;
  titulo: string;
  descricao: string;
  pos: number;
  arquivado: boolean;
  concluido: boolean;
  inicio: string | null;
  entrega: string | null;
  criadoEm: string;
  capaCor: string | null;
  capaCheia: boolean;
  capaAnexoTrelloId: string | null;
  etiquetas: string[];
  membros: string[];
  anexos: { trelloId: string; nome: string; url: string; mime: string; tamanho: number; criadoEm: string }[];
  checklists: { trelloId: string; nome: string; pos: number; itens: { trelloId: string; nome: string; pos: number; feito: boolean }[] }[];
};

export type ImportAtividade = {
  trelloId: string;
  cartaoTrelloId: string;
  tipo: "comentario" | "acao";
  texto: string;
  autor: string;
  criadoEm: string;
};

export type ImportQuadro = {
  estrutura: ImportEstrutura;
  cartoes: ImportCartao[];
  atividades: ImportAtividade[];
};

// --- formato do Trello (só os campos usados) ---

type TrelloAnexo = { id: string; name: string; url: string; mimeType?: string | null; bytes?: number | null; isUpload?: boolean; date?: string };
type TrelloCartao = {
  id: string;
  name: string;
  desc?: string;
  closed: boolean;
  idList: string;
  pos: number;
  idLabels?: string[];
  idMembers?: string[];
  due?: string | null;
  start?: string | null;
  dueComplete?: boolean;
  idAttachmentCover?: string | null;
  cover?: { color?: string | null; idAttachment?: string | null; size?: string | null } | null;
  attachments?: TrelloAnexo[];
};
export type TrelloAcao = {
  id: string;
  type: string;
  date: string;
  memberCreator?: { fullName?: string } | null;
  data: {
    text?: string;
    card?: { id: string; closed?: boolean };
    list?: { name: string };
    listBefore?: { name: string };
    listAfter?: { name: string };
    old?: { closed?: boolean };
    attachment?: { name?: string };
    checklist?: { name?: string };
    checkItem?: { name?: string; state?: string };
    member?: { name?: string };
  };
};
export type TrelloQuadro = {
  id: string;
  name: string;
  desc?: string;
  closed?: boolean;
  prefs?: { backgroundColor?: string | null; backgroundTopColor?: string | null };
  labels?: { id: string; name: string; color: string | null }[];
  lists?: { id: string; name: string; closed: boolean; pos: number; color?: string | null }[];
  cards?: TrelloCartao[];
  members?: { id: string; fullName: string }[];
  checklists?: { id: string; idCard: string; name: string; pos: number; checkItems: { id: string; name: string; pos: number; state: string }[] }[];
  actions?: TrelloAcao[];
};

export function ehExportDoTrello(dados: unknown): dados is TrelloQuadro {
  const t = dados as TrelloQuadro;
  return !!t && typeof t === "object" && typeof t.id === "string" && typeof t.name === "string" && Array.isArray(t.lists) && Array.isArray(t.cards);
}

function data(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// O id do Trello começa com o horário de criação (segundos, em hexadecimal)
export function criadoEmDoId(id: string): string {
  const segundos = parseInt(id.slice(0, 8), 16);
  return Number.isFinite(segundos) && segundos > 0 ? new Date(segundos * 1000).toISOString() : new Date().toISOString();
}

// Frase do histórico no formato do Trello em português, ou null para ações que não aparecem no cartão
export function fraseDaAcao(a: TrelloAcao): string | null {
  const d = a.data;
  switch (a.type) {
    case "createCard":
      return `adicionou este cartão a ${d.list?.name ?? "uma lista"}`;
    case "copyCard":
      return `copiou este cartão para ${d.list?.name ?? "uma lista"}`;
    case "updateCard":
      if (d.listBefore && d.listAfter) return `moveu este cartão de ${d.listBefore.name} para ${d.listAfter.name}`;
      if (d.old?.closed === false && d.card?.closed) return "arquivou este cartão";
      if (d.old?.closed === true && d.card?.closed === false) return "enviou este cartão para o quadro";
      return null;
    case "addAttachmentToCard":
      return `anexou ${d.attachment?.name ?? "um arquivo"} a este cartão`;
    case "addChecklistToCard":
      return `adicionou ${d.checklist?.name ?? "uma checklist"} a este cartão`;
    case "updateCheckItemStateOnCard":
      return d.checkItem?.state === "complete" ? `concluiu ${d.checkItem.name} neste cartão` : null;
    case "addMemberToCard":
      return `adicionou ${d.member?.name ?? "um membro"} a este cartão`;
    default:
      return null;
  }
}

export function converterAcao(a: TrelloAcao): ImportAtividade | null {
  if (!a.data?.card?.id) return null;
  const comentario = a.type === "commentCard";
  // comentários também podiam ter senha em texto aberto
  const texto = comentario ? semSenhas(a.data.text ?? "") : fraseDaAcao(a);
  if (!texto) return null;
  return {
    trelloId: a.id,
    cartaoTrelloId: a.data.card.id,
    tipo: comentario ? "comentario" : "acao",
    texto,
    autor: a.memberCreator?.fullName || "Trello",
    criadoEm: data(a.date) ?? new Date().toISOString(),
  };
}

export function converterQuadro(t: TrelloQuadro): ImportQuadro {
  const cor = [t.prefs?.backgroundColor, t.prefs?.backgroundTopColor].find((c) => /^#[0-9a-f]{6}$/i.test(c ?? "")) ?? "oceano";
  const listas = (t.lists ?? []).map((l) => ({
    trelloId: l.id,
    nome: l.name,
    pos: l.pos,
    arquivada: !!l.closed,
    cor: l.color && CORES_CAPA.includes(l.color) ? l.color : null,
  }));
  const idsListas = new Set(listas.map((l) => l.trelloId));

  const checklistsPorCartao = new Map<string, ImportCartao["checklists"]>();
  for (const k of t.checklists ?? []) {
    const lista = checklistsPorCartao.get(k.idCard) ?? [];
    lista.push({
      trelloId: k.id,
      nome: k.name.slice(0, 200),
      pos: k.pos,
      itens: (k.checkItems ?? []).map((i) => ({ trelloId: i.id, nome: i.name.slice(0, 500), pos: i.pos, feito: i.state === "complete" })),
    });
    checklistsPorCartao.set(k.idCard, lista);
  }

  const cartoes: ImportCartao[] = (t.cards ?? [])
    .filter((c) => idsListas.has(c.idList))
    .map((c) => ({
      trelloId: c.id,
      listaTrelloId: c.idList,
      titulo: (c.name ?? "").slice(0, 300) || "(sem título)",
      descricao: semSenhas(c.desc ?? ""),
      pos: c.pos,
      arquivado: !!c.closed,
      concluido: !!c.dueComplete,
      inicio: data(c.start),
      entrega: data(c.due),
      criadoEm: criadoEmDoId(c.id),
      capaCor: c.cover?.color && CORES_CAPA.includes(c.cover.color) ? c.cover.color : null,
      capaCheia: c.cover?.size === "full",
      capaAnexoTrelloId: c.cover?.idAttachment ?? c.idAttachmentCover ?? null,
      etiquetas: c.idLabels ?? [],
      membros: c.idMembers ?? [],
      anexos: (c.attachments ?? [])
        .filter((a) => /^https?:\/\//i.test(a.url ?? ""))
        .map((a) => ({
          trelloId: a.id,
          nome: (a.name ?? "").slice(0, 200) || "arquivo",
          url: a.url,
          mime: a.mimeType || (a.isUpload ? "application/octet-stream" : "text/uri-list"),
          tamanho: a.bytes ?? 0,
          criadoEm: data(a.date) ?? criadoEmDoId(a.id),
        })),
      checklists: checklistsPorCartao.get(c.id) ?? [],
    }));

  const idsCartoes = new Set(cartoes.map((c) => c.trelloId));
  const atividades = (t.actions ?? [])
    .map(converterAcao)
    .filter((a): a is ImportAtividade => a !== null && idsCartoes.has(a.cartaoTrelloId));

  return {
    estrutura: {
      trelloId: t.id,
      nome: t.name,
      descricao: t.desc ?? "",
      cor,
      etiquetas: (t.labels ?? []).map((e) => ({
        trelloId: e.id,
        nome: e.name ?? "",
        cor: e.color && e.color in CORES_ETIQUETA ? e.color : COR_ETIQUETA_PADRAO,
      })),
      membros: (t.members ?? []).map((m) => ({ trelloId: m.id, nome: m.fullName })),
      listas,
    },
    cartoes,
    atividades,
  };
}

// Divide em lotes que cabem num envio (a Vercel recusa corpos acima de 4,5 MB)
export function emLotes<T>(itens: T[], maxItens: number, maxBytes = 1_500_000): T[][] {
  const lotes: T[][] = [];
  let atual: T[] = [];
  let bytes = 0;
  for (const item of itens) {
    const tamanho = JSON.stringify(item).length;
    if (atual.length && (atual.length >= maxItens || bytes + tamanho > maxBytes)) {
      lotes.push(atual);
      atual = [];
      bytes = 0;
    }
    atual.push(item);
    bytes += tamanho;
  }
  if (atual.length) lotes.push(atual);
  return lotes;
}
