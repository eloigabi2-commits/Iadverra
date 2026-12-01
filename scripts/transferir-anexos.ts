// Transfere os anexos dos quadros do Trello para o Cloudflare R2, a partir dos
// arquivos .json exportados (backup). Cada arquivo vai para "trello/<id do anexo>";
// a lista do que já foi transferido fica no próprio R2 (trello/_transferidos.json)
// e a importação (src/lib/importar-trello.ts) usa essa lista para abrir os anexos
// do R2 em vez do link do Trello.
//
// Uso: npx tsx scripts/transferir-anexos.ts "pasta do backup"
// Precisa de TRELLO_API_KEY, TRELLO_TOKEN e R2_* no .env.local.
// Pode parar e rodar de novo: retoma de onde parou.
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { chaveDoTrello, LISTA_TRANSFERIDOS, type Transferidos } from "../src/lib/arquivos";

type Anexo = { id: string; cartao: string; nome: string; mime: string; bytes: number };

const pasta = process.argv[2];
const chaveApi = process.env.TRELLO_API_KEY?.trim();
const token = process.env.TRELLO_TOKEN?.trim();
if (!pasta || !chaveApi || !token || !process.env.R2_BUCKET) {
  console.error('Uso: npx tsx scripts/transferir-anexos.ts "pasta do backup" (com TRELLO_API_KEY, TRELLO_TOKEN e R2_* no .env.local)');
  process.exit(1);
}

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
});
const bucket = process.env.R2_BUCKET!;
const autorizacao = `OAuth oauth_consumer_key="${chaveApi}", oauth_token="${token}"`;

const PARALELOS = 12;
const POR_SEGUNDO = 9; // o Trello aceita 100 pedidos a cada 10 s por token
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

function lerAnexos(): Anexo[] {
  const mapa = new Map<string, Anexo>();
  const arquivos: string[] = [];
  const andar = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const p = path.join(dir, nome);
      if (statSync(p).isDirectory()) andar(p);
      else if (nome.endsWith(".json") && !nome.startsWith("_")) arquivos.push(p);
    }
  };
  andar(pasta);
  for (const arq of arquivos) {
    const d = JSON.parse(readFileSync(arq, "utf8"));
    for (const c of d.cards ?? []) {
      for (const a of c.attachments ?? []) {
        if (!a.isUpload) continue; // links externos não têm arquivo para baixar
        mapa.set(a.id, { id: a.id, cartao: c.id, nome: a.name || "arquivo", mime: a.mimeType || "application/octet-stream", bytes: a.bytes ?? 0 });
      }
    }
  }
  console.log(`${arquivos.length} quadros, ${mapa.size} anexos com arquivo`);
  return [...mapa.values()];
}

async function lerTransferidos(): Promise<Transferidos> {
  try {
    const r = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: LISTA_TRANSFERIDOS }));
    return JSON.parse(await r.Body!.transformToString()) as Transferidos;
  } catch {
    return {};
  }
}

async function salvarTransferidos(lista: Transferidos) {
  const corpo = JSON.stringify(lista);
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: LISTA_TRANSFERIDOS, Body: corpo, ContentType: "application/json" }));
  writeFileSync(path.join(pasta, "_transferidos.json"), corpo);
}

// Limita o ritmo dos pedidos ao Trello
let proximoHorario = 0;
async function vez() {
  const agora = Date.now();
  const minha = Math.max(agora, proximoHorario);
  proximoHorario = minha + 1000 / POR_SEGUNDO;
  if (minha > agora) await espera(minha - agora);
}

async function baixar(a: Anexo): Promise<{ corpo: Uint8Array; mime: string } | { erro: string }> {
  const url = `https://api.trello.com/1/cards/${a.cartao}/attachments/${a.id}/download/${encodeURIComponent(a.nome)}`;
  for (let tentativa = 1; tentativa <= 5; tentativa++) {
    await vez();
    const r = await fetch(url, { headers: { Authorization: autorizacao } }).catch(() => null);
    if (r?.ok) {
      const mime = r.headers.get("content-type")?.split(";")[0] || a.mime;
      return { corpo: new Uint8Array(await r.arrayBuffer()), mime: mime === "application/octet-stream" ? a.mime : mime };
    }
    if (r?.status === 401) throw new Error("Trello recusou a chave ou o token (401): confira TRELLO_API_KEY e TRELLO_TOKEN");
    if (r && [403, 404].includes(r.status)) return { erro: `HTTP ${r.status}` };
    await espera(r?.status === 429 ? 15000 : 2000 * tentativa);
  }
  return { erro: "falhou 5 vezes" };
}

async function main() {
  const anexos = lerAnexos();
  const feitos = await lerTransferidos();
  // LIMITE=30 transfere só alguns, para testar
  const limite = Number(process.env.LIMITE || 0);
  const fila = anexos.filter((a) => !feitos[a.id]).slice(0, limite || undefined);
  const totalBytes = fila.reduce((s, a) => s + a.bytes, 0);
  console.log(`já transferidos: ${Object.keys(feitos).length}; faltam ${fila.length} (${(totalBytes / 1024 ** 3).toFixed(2)} GB)`);

  const falhas: Record<string, string> = {};
  let feitosAgora = 0;
  let bytesAgora = 0;
  let desdeSalvar = 0;
  const inicio = Date.now();

  async function trabalhador() {
    for (;;) {
      const a = fila.shift();
      if (!a) return;
      const r = await baixar(a);
      if ("erro" in r) {
        falhas[a.id] = `${r.erro} — ${a.nome}`;
        continue;
      }
      for (let tentativa = 1; ; tentativa++) {
        try {
          await s3.send(
            new PutObjectCommand({
              Bucket: bucket,
              Key: chaveDoTrello(a.id),
              Body: r.corpo,
              ContentType: r.mime,
              ContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(a.nome)}`,
            }),
          );
          break;
        } catch (e) {
          if (tentativa >= 4) throw e;
          await espera(3000 * tentativa);
        }
      }
      feitos[a.id] = { mime: r.mime, tamanho: r.corpo.length };
      feitosAgora++;
      bytesAgora += r.corpo.length;
      if (++desdeSalvar >= 200) {
        desdeSalvar = 0;
        await salvarTransferidos(feitos);
      }
      if (feitosAgora % 100 === 0) {
        const seg = (Date.now() - inicio) / 1000;
        const ritmo = feitosAgora / seg;
        const restam = fila.length;
        console.log(
          `${feitosAgora} transferidos (${(bytesAgora / 1024 ** 3).toFixed(2)} GB), faltam ${restam}, ` +
            `${ritmo.toFixed(1)}/s, previsão ${Math.round(restam / ritmo / 60)} min, falhas ${Object.keys(falhas).length}`,
        );
      }
    }
  }

  await Promise.all(Array.from({ length: PARALELOS }, trabalhador));
  await salvarTransferidos(feitos);
  writeFileSync(path.join(pasta, "_falhas.json"), JSON.stringify(falhas, null, 1));
  console.log(
    `Fim: ${feitosAgora} transferidos agora (${(bytesAgora / 1024 ** 3).toFixed(2)} GB), total ${Object.keys(feitos).length} de ${anexos.length}; ` +
      `${Object.keys(falhas).length} falhas (lista em _falhas.json)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
