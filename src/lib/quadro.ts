// Usado no navegador (quadro) e no servidor: nada de banco ou cookies aqui

// Cores das etiquetas com os mesmos nomes do Trello, para a importação manter tudo igual.
// [tema claro, tema escuro]
export const CORES_ETIQUETA: Record<string, [string, string]> = {
  green_light: ["#baf3db", "#164b35"],
  green: ["#4bce97", "#216e4e"],
  green_dark: ["#1f845a", "#4bce97"],
  yellow_light: ["#f8e6a0", "#533f04"],
  yellow: ["#f5cd47", "#7f5f01"],
  yellow_dark: ["#946f00", "#e2b203"],
  orange_light: ["#fedec8", "#702e00"],
  orange: ["#fea362", "#a54800"],
  orange_dark: ["#c25100", "#fea362"],
  red_light: ["#ffd5d2", "#5d1f1a"],
  red: ["#f87168", "#ae2e24"],
  red_dark: ["#c9372c", "#f87168"],
  purple_light: ["#dfd8fd", "#352c63"],
  purple: ["#9f8fef", "#5e4db2"],
  purple_dark: ["#6e5dc6", "#9f8fef"],
  blue_light: ["#cce0ff", "#09326c"],
  blue: ["#579dff", "#0055cc"],
  blue_dark: ["#0c66e4", "#579dff"],
  sky_light: ["#c6edfb", "#164555"],
  sky: ["#6cc3e0", "#206a83"],
  sky_dark: ["#227d9b", "#6cc3e0"],
  lime_light: ["#d3f1a7", "#37471f"],
  lime: ["#94c748", "#4c6b1f"],
  lime_dark: ["#5b7f24", "#94c748"],
  pink_light: ["#fdd0ec", "#50253f"],
  pink: ["#e774bb", "#943d73"],
  pink_dark: ["#ae4787", "#e774bb"],
  black_light: ["#dcdfe4", "#454f59"],
  black: ["#8590a2", "#596773"],
  black_dark: ["#626f86", "#8c9bab"],
};

export const COR_ETIQUETA_PADRAO = "black";

// Ordem da grade de cores do editor de etiquetas do Trello (linhas: claro, médio, escuro)
export const GRADE_ETIQUETAS = ["_light", "", "_dark"].flatMap((tom) =>
  ["green", "yellow", "orange", "red", "purple", "blue", "sky", "lime", "pink", "black"].map((c) => c + tom),
);

export function corDaEtiqueta(cor: string, escuro = false): string {
  const par = CORES_ETIQUETA[cor] ?? CORES_ETIQUETA[COR_ETIQUETA_PADRAO];
  return par[escuro ? 1 : 0];
}

export function textoDaEtiqueta(cor: string, escuro = false): string {
  if (escuro) return cor.endsWith("_dark") ? "#1d2125" : "#ffffff";
  return cor.endsWith("_dark") || cor === "black" ? "#ffffff" : "#172b4d";
}

const NOMES_CORES: Record<string, string> = {
  green: "verde",
  yellow: "amarelo",
  orange: "laranja",
  red: "vermelho",
  purple: "roxo",
  blue: "azul",
  sky: "céu",
  lime: "lima",
  pink: "rosa",
  black: "cinza",
};

export function nomeDaCor(cor: string): string {
  const [base, tom] = cor.split("_");
  const nome = NOMES_CORES[base] ?? base;
  return tom === "light" ? `${nome} claro` : tom === "dark" ? `${nome} escuro` : nome;
}

// Capas coloridas e cores de lista usam os tons médios
export const CORES_CAPA = ["green", "yellow", "orange", "red", "purple", "blue", "sky", "lime", "pink", "black"];

// Fundos de quadro: degradês no estilo dos do Trello, ou cor sólida em "#rrggbb"
export const FUNDOS: Record<string, { nome: string; css: string }> = {
  oceano: { nome: "Oceano", css: "linear-gradient(135deg, #0c66e4 0%, #37b4c3 100%)" },
  nevasca: { nome: "Nevasca", css: "linear-gradient(135deg, #00bfe8 0%, #0055cc 100%)" },
  cristal: { nome: "Cristal", css: "linear-gradient(135deg, #3b2e92 0%, #2f80ed 100%)" },
  arcoiris: { nome: "Arco-íris", css: "linear-gradient(135deg, #e774bb 0%, #f5cd47 50%, #4bce97 100%)" },
  pessego: { nome: "Pêssego", css: "linear-gradient(135deg, #f87168 0%, #fea362 100%)" },
  flor: { nome: "Flor", css: "linear-gradient(135deg, #ae4787 0%, #f87168 100%)" },
  terra: { nome: "Terra", css: "linear-gradient(135deg, #1f845a 0%, #94c748 100%)" },
  alienigena: { nome: "Alienígena", css: "linear-gradient(135deg, #5e4db2 0%, #e774bb 100%)" },
  noturno: { nome: "Noturno", css: "linear-gradient(135deg, #0c2a4d 0%, #6e5dc6 100%)" },
  aurora: { nome: "Aurora", css: "linear-gradient(135deg, #164b35 0%, #227d9b 55%, #6e5dc6 100%)" },
};

export const CORES_SOLIDAS = ["#0079bf", "#d29034", "#519839", "#b04632", "#89609e", "#cd5a91", "#4bbf6b", "#00aecc", "#838c91"];

export function fundoValido(cor: string): boolean {
  return cor in FUNDOS || /^#[0-9a-f]{6}$/i.test(cor);
}

export function fundoDoQuadro(cor: string): string {
  return FUNDOS[cor]?.css ?? (/^#[0-9a-f]{6}$/i.test(cor) ? cor : FUNDOS.oceano.css);
}

// Posição entre dois vizinhos (null = começo ou fim da lista)
export function posEntre(antes: number | null, depois: number | null): number {
  if (antes === null && depois === null) return 65536;
  if (antes === null) return depois! / 2;
  if (depois === null) return antes + 65536;
  return (antes + depois) / 2;
}

// Avatar: iniciais e uma cor fixa por nome, como o Trello faz para quem não tem foto
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  return ((partes[0][0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

const CORES_AVATAR = ["#0055cc", "#1f845a", "#c25100", "#ae2e24", "#5e4db2", "#206a83", "#943d73", "#4c6b1f", "#626f86"];

export function corDoAvatar(nome: string): string {
  let h = 0;
  for (const ch of nome) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES_AVATAR[h % CORES_AVATAR.length];
}

// Datas no formato do Trello em português: "30 de nov.", "30 de nov. de 2025, 17:00"
export const MESES_CURTOS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
export const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function hora(d: Date) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function dataCurta(d: Date): string {
  const ano = d.getFullYear() !== new Date().getFullYear() ? ` de ${d.getFullYear()}` : "";
  return `${d.getDate()} de ${MESES_CURTOS[d.getMonth()]}${ano}`;
}

export function dataComHora(d: Date): string {
  return `${dataCurta(d)}, ${hora(d)}`;
}

export function dataCompleta(d: Date): string {
  return `${d.getDate()} de ${MESES_CURTOS[d.getMonth()]} de ${d.getFullYear()}, ${hora(d)}`;
}

// Situação do prazo, para a cor do selo: concluído (verde), atrasado (vermelho), vence em 24 h (amarelo)
export function situacaoDaEntrega(
  entrega: Date | null,
  concluido: boolean,
  agora = new Date(),
): "concluido" | "atrasado" | "hoje" | null {
  if (!entrega) return null;
  if (concluido) return "concluido";
  const diff = entrega.getTime() - agora.getTime();
  if (diff < 0) return "atrasado";
  if (diff < 24 * 60 * 60 * 1000) return "hoje";
  return null;
}

// Linhas com senha não entram no quadro: ficavam em texto aberto na descrição do Trello
const LINHA_COM_SENHA = /senha/i;

export function semSenhas(descricao: string): string {
  return descricao
    .split("\n")
    .map((linha) => (LINHA_COM_SENHA.test(linha) ? "Senha: (não guardada no painel)" : linha))
    .join("\n");
}

// a Vercel recusa corpos acima de 4,5 MB nas rotas
export const ANEXO_MAX_BYTES = 4 * 1024 * 1024;
