// Markdown do Trello (descrições e comentários) virando elementos React, sem HTML cru
import type { ReactNode } from "react";

const LINK_SEGURO = /^(https?:\/\/|mailto:)/i;

function inline(texto: string, chave: string): ReactNode[] {
  const saida: ReactNode[] = [];
  // ordem importa: código, link, negrito, itálico, tachado, url solta
  const padrao = /(`[^`]+`)|\[([^\]]+)\]\(([^)\s]+)\)|(\*\*|__)(.+?)\4|(\*|_)([^*_]+?)\6|~~(.+?)~~|(https?:\/\/[^\s<]+[^\s<.,;:!?)\]])/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = padrao.exec(texto))) {
    if (m.index > ultimo) saida.push(texto.slice(ultimo, m.index));
    const k = `${chave}-${i++}`;
    if (m[1]) saida.push(<code key={k}>{m[1].slice(1, -1)}</code>);
    else if (m[2] !== undefined) {
      saida.push(
        LINK_SEGURO.test(m[3]) ? (
          <a key={k} href={m[3]} target="_blank" rel="noreferrer noopener">
            {inline(m[2], k)}
          </a>
        ) : (
          m[0]
        ),
      );
    } else if (m[5] !== undefined) saida.push(<strong key={k}>{inline(m[5], k)}</strong>);
    else if (m[7] !== undefined) saida.push(<em key={k}>{inline(m[7], k)}</em>);
    else if (m[8] !== undefined) saida.push(<del key={k}>{inline(m[8], k)}</del>);
    else if (m[9]) {
      saida.push(
        <a key={k} href={m[9]} target="_blank" rel="noreferrer noopener">
          {m[9]}
        </a>,
      );
    }
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) saida.push(texto.slice(ultimo));
  return saida;
}

function comQuebras(linhas: string[], chave: string): ReactNode[] {
  return linhas.flatMap((l, i) => (i === 0 ? inline(l, `${chave}-${i}`) : [<br key={`${chave}-br${i}`} />, ...inline(l, `${chave}-${i}`)]));
}

export default function Markdown({ texto, className }: { texto: string; className?: string }) {
  const linhas = texto.replace(/\r\n/g, "\n").split("\n");
  const blocos: ReactNode[] = [];
  let i = 0;
  let n = 0;
  while (i < linhas.length) {
    const linha = linhas[i];
    const k = `b${n++}`;
    if (!linha.trim()) {
      i++;
      continue;
    }
    const titulo = linha.match(/^(#{1,3})\s+(.*)$/);
    if (titulo) {
      const Tag = (["h1", "h2", "h3"] as const)[titulo[1].length - 1];
      blocos.push(<Tag key={k}>{inline(titulo[2], k)}</Tag>);
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(linha)) {
      blocos.push(<hr key={k} />);
      i++;
      continue;
    }
    if (/^\s*[-*+]\s+/.test(linha)) {
      const itens: string[] = [];
      while (i < linhas.length && /^\s*[-*+]\s+/.test(linhas[i])) itens.push(linhas[i++].replace(/^\s*[-*+]\s+/, ""));
      blocos.push(
        <ul key={k}>
          {itens.map((t, j) => (
            <li key={j}>{inline(t, `${k}-${j}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(linha)) {
      const itens: string[] = [];
      while (i < linhas.length && /^\s*\d+[.)]\s+/.test(linhas[i])) itens.push(linhas[i++].replace(/^\s*\d+[.)]\s+/, ""));
      blocos.push(
        <ol key={k}>
          {itens.map((t, j) => (
            <li key={j}>{inline(t, `${k}-${j}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    if (/^>\s?/.test(linha)) {
      const citacao: string[] = [];
      while (i < linhas.length && /^>\s?/.test(linhas[i])) citacao.push(linhas[i++].replace(/^>\s?/, ""));
      blocos.push(<blockquote key={k}>{comQuebras(citacao, k)}</blockquote>);
      continue;
    }
    // parágrafo: linhas seguidas até uma em branco ou outro bloco
    const paragrafo: string[] = [];
    while (
      i < linhas.length &&
      linhas[i].trim() &&
      !/^(#{1,3}\s|>|\s*[-*+]\s+|\s*\d+[.)]\s+|-{3,}\s*$)/.test(linhas[i])
    ) {
      paragrafo.push(linhas[i++]);
    }
    if (paragrafo.length === 0) paragrafo.push(linhas[i++]);
    blocos.push(<p key={k}>{comQuebras(paragrafo, k)}</p>);
  }
  return <div className={`tq-md break-words ${className ?? ""}`}>{blocos}</div>;
}
