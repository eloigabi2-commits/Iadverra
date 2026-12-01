import { posEntre } from "@/lib/quadro";
import type { AnexoDados, CartaoDados, QuadroDados } from "./tipos";

export function urlDoAnexo(anexo: AnexoDados, baixar = false): string {
  if (anexo.link) return anexo.link;
  return `/api/painel/anexos/${anexo.id}${baixar ? "?baixar=1" : ""}`;
}

export function ehImagem(anexo: AnexoDados): boolean {
  return !anexo.link && anexo.mime.startsWith("image/");
}

export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Manda os arquivos um por um para a rota de anexos; devolve os erros para mostrar
export async function enviarArquivos(cartaoId: string, arquivos: File[]): Promise<string[]> {
  const erros: string[] = [];
  for (const arquivo of arquivos) {
    const form = new FormData();
    form.set("cartaoId", cartaoId);
    form.set("arquivo", arquivo);
    const resposta = await fetch("/api/painel/anexos", { method: "POST", body: form }).catch(() => null);
    if (!resposta?.ok) {
      const corpo = resposta ? await resposta.json().catch(() => null) : null;
      erros.push(`${arquivo.name}: ${corpo?.erro ?? "falha no envio"}`);
    }
  }
  return erros;
}

// Tira o cartão de onde está e põe antes de "antesDe" (null = fim) na lista de destino
export function moverLocal(
  quadro: QuadroDados,
  cartaoId: string,
  listaId: string,
  antesDe: string | null,
): { quadro: QuadroDados; pos: number } | null {
  let cartao: CartaoDados | undefined;
  const listas = quadro.listas.map((l) => {
    const achado = l.cartoes.find((c) => c.id === cartaoId);
    if (!achado) return l;
    cartao = achado;
    return { ...l, cartoes: l.cartoes.filter((c) => c.id !== cartaoId) };
  });
  const destino = listas.find((l) => l.id === listaId);
  if (!cartao || !destino) return null;
  const abertos = destino.cartoes.filter((c) => !c.arquivado);
  let indice = antesDe ? abertos.findIndex((c) => c.id === antesDe) : abertos.length;
  if (indice < 0) indice = abertos.length;
  const pos = posEntre(abertos[indice - 1]?.pos ?? null, abertos[indice]?.pos ?? null);
  const movido = { ...cartao, pos };
  const cartoes = [...destino.cartoes.filter((c) => c.id !== cartaoId), movido].sort((a, b) => a.pos - b.pos);
  return { quadro: { ...quadro, listas: listas.map((l) => (l.id === destino.id ? { ...l, cartoes } : l)) }, pos };
}

// Converte uma data ISO para os campos dos inputs (dd/mm/aaaa e hh:mm), no fuso do navegador
export function paraCampos(iso: string | null): { data: string; hora: string } {
  if (!iso) return { data: "", hora: "" };
  const d = new Date(iso);
  return {
    data: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`,
    hora: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
  };
}

export function deCampos(data: string, hora: string): Date | null {
  const m = data.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const h = hora.trim().match(/^(\d{1,2}):(\d{2})$/);
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), h ? Number(h[1]) : 12, h ? Number(h[2]) : 0);
  return Number.isNaN(d.getTime()) ? null : d;
}
