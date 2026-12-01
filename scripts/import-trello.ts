// Importa quadros do Trello pela linha de comando. É o mesmo processo da tela
// /painel/quadros/importar; use o script para arquivos grandes demais para o
// navegador ou para automatizar.
//
// Uso:
//   1. No Trello: menu do quadro > Imprimir, exportar e compartilhar > Exportar como JSON
//   2. npm run db:import-trello -- quadro1.json [quadro2.json ...]
//
// Opcional: TRELLO_API_KEY e TRELLO_TOKEN (https://trello.com/power-ups/admin)
// trazem todos os comentários e o histórico pela API (o JSON exportado só tem as
// últimas 1000 ações) e baixam os anexos para o banco. Sem eles, cada anexo fica
// como link do Trello.
//
// Rodar de novo atualiza os mesmos quadros (pelo id do Trello) sem duplicar.
// Linhas com "senha" na descrição e nos comentários não são importadas.
import "dotenv/config";
import { readFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import { baixarAnexos, importarAtividades, importarCartoes, importarEstrutura, importarHistoricoDaApi } from "../src/lib/importar-trello";
import { converterQuadro, ehExportDoTrello, emLotes } from "../src/lib/trello-formato";

const chave = process.env.TRELLO_API_KEY?.trim();
const token = process.env.TRELLO_TOKEN?.trim();
const api = chave && token ? { chave, token } : null;

async function importarArquivo(caminho: string) {
  const dados: unknown = JSON.parse(readFileSync(caminho, "utf8"));
  if (!ehExportDoTrello(dados)) throw new Error(`${caminho} não é um quadro exportado do Trello`);
  const { estrutura, cartoes, atividades } = converterQuadro(dados);
  console.log(`Quadro "${estrutura.nome}": ${cartoes.length} cartões, ${estrutura.listas.length} listas`);

  const quadroId = await importarEstrutura(estrutura);
  let feitos = 0;
  for (const lote of emLotes(cartoes, 250)) {
    feitos += await importarCartoes(quadroId, lote);
    console.log(`  ${feitos}/${cartoes.length} cartões`);
  }

  if (api) {
    let antes: string | null = null;
    let total = 0;
    do {
      const r = await importarHistoricoDaApi(quadroId, api, antes);
      total += r.importados;
      antes = r.proximo;
    } while (antes);
    console.log(`  ${total} comentários e itens de histórico (API)`);
    let restantes = Infinity;
    while (restantes > 0) {
      const r = await baixarAnexos(quadroId, api, 10);
      restantes = r.restantes;
      if (r.baixados + r.falhas === 0) break;
      console.log(`  anexos: faltam ${restantes}`);
    }
  } else {
    let gravados = 0;
    for (const lote of emLotes(atividades, 1000)) gravados += await importarAtividades(quadroId, lote);
    console.log(`  ${gravados} comentários e itens de histórico novos`);
  }
  console.log(`Pronto: /painel/quadros/${quadroId}`);
}

async function main() {
  const caminhos = process.argv.slice(2);
  if (!caminhos.length) {
    console.error("Uso: npm run db:import-trello -- quadro1.json [quadro2.json ...]");
    process.exit(1);
  }
  for (const caminho of caminhos) await importarArquivo(caminho);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
