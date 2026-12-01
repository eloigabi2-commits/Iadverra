// Arquivos dos cartões no Cloudflare R2 (API compatível com S3). O bucket é privado:
// o app confere o login do painel e entrega um link assinado que vale por pouco tempo.
import { DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cliente: S3Client | null = null;

export function r2Configurado(): boolean {
  return !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET);
}

function s3(): S3Client {
  if (!r2Configurado()) throw new Error("R2 não configurado (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET)");
  cliente ??= new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
  });
  return cliente;
}

const bucket = () => process.env.R2_BUCKET!;

// Nome do arquivo no cabeçalho, aceitando acentos
function disposicao(nome: string, baixar: boolean) {
  return `${baixar ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(nome)}`;
}

export async function guardarArquivo(chave: string, corpo: Uint8Array, mime: string, nome: string) {
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: chave,
      Body: corpo,
      ContentType: mime,
      ContentDisposition: disposicao(nome, false),
    }),
  );
}

// Só estes abrem no navegador; o resto sempre baixa, para um HTML anexado não rodar como página
const ABRE_NO_NAVEGADOR = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);

export async function linkAssinado(chave: string, nome: string, mime: string, baixar: boolean): Promise<string> {
  const inline = ABRE_NO_NAVEGADOR.has(mime) && !baixar;
  return getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: bucket(),
      Key: chave,
      ResponseContentDisposition: disposicao(nome, !inline),
      ResponseContentType: inline ? mime : "application/octet-stream",
    }),
    { expiresIn: 60 * 60 },
  );
}

export async function apagarArquivo(chave: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: chave }));
}

// Vários de uma vez (até 1000 por pedido ao R2)
export async function apagarArquivos(chaves: string[]) {
  for (let i = 0; i < chaves.length; i += 1000) {
    const lote = chaves.slice(i, i + 1000);
    await s3().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: lote.map((Key) => ({ Key })), Quiet: true } }));
  }
}

// Anexos vindos do Trello: chave fixa pelo id do anexo no Trello, para a transferência
// (scripts/transferir-anexos.ts) e a importação se encontrarem sem depender uma da outra
export function chaveDoTrello(idAnexoTrello: string): string {
  return `trello/${idAnexoTrello}`;
}

export const LISTA_TRANSFERIDOS = "trello/_transferidos.json";
export type Transferidos = Record<string, { mime: string; tamanho: number }>;

let cacheTransferidos: { quando: number; lista: Transferidos } | null = null;

// O que a transferência já mandou para o R2 (lido no máximo a cada 5 minutos)
export async function anexosTransferidos(): Promise<Transferidos> {
  if (!r2Configurado()) return {};
  if (cacheTransferidos && Date.now() - cacheTransferidos.quando < 5 * 60 * 1000) return cacheTransferidos.lista;
  try {
    const r = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: LISTA_TRANSFERIDOS }));
    const lista = JSON.parse(await r.Body!.transformToString()) as Transferidos;
    cacheTransferidos = { quando: Date.now(), lista };
    return lista;
  } catch {
    return {};
  }
}
