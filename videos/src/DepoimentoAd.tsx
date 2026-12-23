import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";
import CAPTIONS_JOAO from "./video5-captions.json";
import CAPTIONS_V1 from "./verde1-captions.json";
import CAPTIONS_V2 from "./verde2-captions.json";
import CAPTIONS_V3 from "./verde3-captions.json";
import CAPTIONS_V4 from "./verde4-captions.json";
import CAPTIONS_V5 from "./verde5-captions.json";
import CAPTIONS_V6 from "./verde6-captions.json";
import CAPTIONS_V7 from "./verde7-captions.json";
import CAPTIONS_V8 from "./verde8-captions.json";
import CAPTIONS_V9 from "./verde9-captions.json";
import CAPTIONS_V10 from "./verde10-captions.json";
import CAPTIONS_V11 from "./verde11-captions.json";
import CAPTIONS_V12 from "./verde12-captions.json";
import CAPTIONS_V13 from "./verde13-captions.json";
import CAPTIONS_V14 from "./verde14-captions.json";
import CAPTIONS_DEZ from "./dezembro-captions.json";
import FACE_DEZ from "./dezembro-face.json";

// Vídeos falados com legenda palavra a palavra, logo como marca d'água e
// trilha bem baixinha, cortando os bastidores do começo e do fim.
// Legendas: scripts/transcrever.py + scripts/captions.py → *-captions.json.

const FPS = 30;
const SANS = "Manrope";

loadFont({ family: SANS, url: staticFile("fonts/manrope-latin-800-normal.woff2"), weight: "800" });

type Caption = { start: number; end: number; words: { t: string; s: number }[] };

type Cfg = {
  video: string;
  captions: Caption[];
  // corte (s do vídeo original)
  trim: { start: number; end: number };
  logo: { src: string; style: React.CSSProperties };
  music?: { src: string; volume: number };
  // altura da legenda (padrão 1440); sobe quando há banner embaixo
  captionTop?: number;
  // zooms rápidos em poucas palavras de impacto (s)
  punches?: number[];
  // banner fixo embaixo o vídeo todo; pulsa nos momentos de `hits` (s)
  banner?: { src: string; top: number; width: number; aspect: number; hits: number[] };
  // ícones pontuais ao lado da cabeça (na posição média do rosto)
  pops?: Pop[];
  // clipes de cobertura (b-roll) por cima do vídeo, com a voz e a
  // legenda seguindo; `at` em s do vídeo original
  // skip: s a pular no começo do clipe; pos: enquadramento no corte vertical
  captionColor?: string;
  flag?: { at: number; dur: number; src: string };
  broll?: { at: number; dur: number; src: string; skip?: number; pos?: string; text?: string; hold?: boolean; bg?: string; shrink?: number }[];
  face?: number[][];
  // seta em "clique no botão abaixo"
  arrow?: { from: number; to: number; top: number };
};

type Pop = { from: number; to: number; side: -1 | 1; bg: string; icon?: string; label?: string };

const C = { red: "#ef233c", green: "#22c55e", blue: "#2b35a8", teal: "#32bcad", gold: "#f5b700", ink: "#0b1020" };

const I = {
  alert: "M12 7v6M12 16.8v.1",
  bank: "M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18",
  card: "M3 6h18v12H3zM3 10h18M7 15h4",
  pix: "M12 3l9 9-9 9-9-9z",
  x: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  shield: "M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6zM8.5 12l2.5 2.5 4.8-5",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  down: "M12 4v15M5 12l7 7 7-7",
};

const VERDE_LOGO: React.CSSProperties = {
  top: 70,
  right: 50,
  width: 150,
  opacity: 0.9,
  filter: "drop-shadow(0 4px 10px rgba(0,0,0,.3))",
};

export const CFGS = {
  // depoimento do João, cozinheiro ("enrolei" e "Esclarece Soluções"
  // corrigidos à mão na transcrição)
  joao: {
    video: "video5/original.mp4",
    captions: CAPTIONS_JOAO,
    trim: { start: 1.25, end: 33.5 },
    logo: {
      src: "video5/logo-esclarece-azul.png",
      style: { top: 60, left: 50, width: 170, filter: "drop-shadow(0 0 6px rgba(255,255,255,.7))" },
    },
    music: { src: "video5/musica.wav", volume: 0.03 },
  },
  // iGreen: três vídeos na subestação; logo no céu, canto superior direito
  verde1: {
    video: "verde/v1.mov",
    captions: CAPTIONS_V1,
    trim: { start: 2.45, end: 33.7 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica.wav", volume: 0.12 },
  },
  verde2: {
    video: "verde/v2.mov",
    captions: CAPTIONS_V2,
    trim: { start: 0.15, end: 34.3 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica.wav", volume: 0.12 },
  },
  verde3: {
    video: "verde/v3.mov",
    captions: CAPTIONS_V3,
    trim: { start: 0.15, end: 32.6 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica.wav", volume: 0.12 },
  },
  // iGreen, vídeo explicativo (só legenda e logo; "iGreen" depois de
  // "licenciado da" corrigido à mão: a transcrição inteira tinha pulado)
  verde4: {
    video: "verde/v4.mp4",
    captions: CAPTIONS_V4,
    trim: { start: 0, end: 99.9 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
  },
  // iGreen: cadastro pré-aprovado e explicativo da lei 14.300
  verde5: {
    video: "verde/v5.mov",
    captions: CAPTIONS_V5,
    trim: { start: 0.3, end: 55.4 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
  },
  verde6: {
    video: "verde/v6.mov",
    captions: CAPTIONS_V6,
    trim: { start: 0.35, end: 96.1 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
  },
  verde7: {
    flag: { at: 6.9, dur: 2.2, src: "bandeiras/mg.png" },
    video: "verde/v7.mov",
    captions: CAPTIONS_V7,
    trim: { start: 0, end: 41.0 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  verde8: {
    flag: { at: 7.0, dur: 2.2, src: "bandeiras/sp.png" },
    video: "verde/v8.mov",
    captions: CAPTIONS_V8,
    trim: { start: 0, end: 35.0 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  verde9: {
    flag: { at: 1.4, dur: 2.2, src: "bandeiras/mg.png" },
    video: "verde/v9.mov",
    captions: CAPTIONS_V9,
    trim: { start: 0, end: 39.2 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  verde10: {
    flag: { at: 2.2, dur: 2.2, src: "bandeiras/sp.png" },
    video: "verde/v10.mov",
    captions: CAPTIONS_V10,
    trim: { start: 0, end: 39.2 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  verde11: {
    flag: { at: 1.7, dur: 2.2, src: "bandeiras/sp.png" },
    video: "verde/v11.mov",
    captions: CAPTIONS_V11,
    trim: { start: 0, end: 40.1 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  verde12: {
    flag: { at: 4.4, dur: 2.2, src: "bandeiras/mg.png" },
    video: "verde/v12.mov",
    captions: CAPTIONS_V12,
    trim: { start: 0, end: 33.5 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  verde13: {
    flag: { at: 4.9, dur: 2.2, src: "bandeiras/sp.png" },
    video: "verde/v13.mp4",
    captions: CAPTIONS_V13,
    trim: { start: 0, end: 37.7 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  verde14: {
    flag: { at: 11.7, dur: 2.2, src: "bandeiras/mg.png" },
    video: "verde/v14.mp4",
    captions: CAPTIONS_V14,
    trim: { start: 0, end: 46.3 },
    logo: { src: "verde/logo-verde.png", style: VERDE_LOGO },
    music: { src: "verde/musica-longa.wav", volume: 0.12 },
    captionColor: "#2fae57",
  },
  // promoção de dezembro (Esclarece Soluções), com o banner de fim de ano
  dezembro: {
    video: "dezembro/original.mov",
    captions: CAPTIONS_DEZ,
    trim: { start: 1.0, end: 70.1 },
    logo: {
      src: "legenda/logo-esclarece.png",
      style: { top: 60, right: 40, width: 210, opacity: 0.9, filter: "drop-shadow(0 4px 10px rgba(0,0,0,.45))" },
    },
    music: { src: "dezembro/musica.wav", volume: 0.13 },
    captionTop: 1180,
    punches: [2.38, 10.28, 14.74, 25.84, 38.1, 40.8, 48.72, 55.76, 62.22],
    face: FACE_DEZ,
    pops: [
      { from: 2.38, to: 4.2, side: -1, bg: C.red, icon: I.alert },
      { from: 8.56, to: 10.2, side: 1, bg: C.ink, icon: I.bank },
      { from: 10.28, to: 12.0, side: -1, bg: C.blue, icon: I.card },
      { from: 14.74, to: 16.2, side: 1, bg: C.teal, icon: I.pix },
      { from: 25.34, to: 27.0, side: -1, bg: C.red, icon: I.x },
      { from: 38.1, to: 39.8, side: 1, bg: C.green, icon: I.check },
      { from: 48.72, to: 50.6, side: -1, bg: C.blue, label: "30" },
      { from: 54.4, to: 55.7, side: 1, bg: C.green, icon: I.shield },
      { from: 55.76, to: 56.9, side: -1, bg: C.gold, icon: I.bolt },
    ],
    arrow: { from: 57.02, to: 59.6, top: 1290 },
    banner: { src: "dezembro/banner-dezembro.png", top: 1440, width: 1040, aspect: 600 / 1594, hits: [40.8, 62.22, 65.36] },
  },
} satisfies Record<string, Cfg>;

const B = (at: number, dur: number, id: number | string, skip = 0, pos = "50% 50%") => ({
  at,
  dur,
  // imagens vão com a extensão; vídeos só com o nome
  src: String(id).includes(".") ? `broll/${id}` : `broll/${id}.mp4`,
  skip,
  pos,
});

export const CFGS_DARK = {
  // começa com ele falando; depois pessoas reais (Pixabay) no assunto da fala.
  // pos: enquadramento da pessoa no corte vertical
  verde5dark: {
    ...CFGS.verde5,
    captionColor: "#2fae57",
    broll: [
      B(2.9, 5.2, "u-feliz"), // "se você está recebendo… pré-aprovado" → mulher feliz no celular
      { ...B(8.9, 4.05, "u-equipe"), hold: true }, // "nossa equipe já está finalizando" → equipe de atendimento
      B(12.5, 5.9, "u-foto-conta2", 0, "55% 50%"), // "preciso de uma foto… pelo WhatsApp mesmo" → mulher fotografando com o celular
      { ...B(21.6, 2.75, "u-conta-foto", 0, "50% 50%"), hold: true }, // "tira a foto da conta inteira" → pessoa fotografando a conta
      B(23.9, 5.8, "u-avaliar", 0, "50% 50%"), // "para que a gente possa avaliar… impostos" → senhor analisando a conta
      { ...B(38.6, 5.9, "u-doc-anim", 0, "50% 50%"), bg: "#f5f3ed", shrink: 0.78 }, // "então me manda uma foto… documento… mandar agora" → documento sendo validado
      B(48.4, 4.7, "u-atendente2"), // "em seguida… para finalizar" → atendente de fone
    ],
  },
  verde6dark: {
    ...CFGS.verde6,
    captionColor: "#2fae57",
    broll: [
      B(7.5, 11.1, "materia-conta-luz.jpg"), // "É, muita gente… vai piorar ainda mais" → matéria da conta de luz
      // trecho inicial até "eu sou o Ricardo Eloi" sem cobertura
      B(23.3, 7.4, "u-familia2", 0, "pan"), // "800 mil famílias" → família brasileira em casa
      B(32.7, 6.9, "u-casal-fatura"), // "na sua fatura" → casal com a fatura na mão
      { ...B(39.6, 3.6, "none"), text: "LEI 14.300" }, // "foi criada a lei 14.300" → banner em cima do Ricardo
      { ...B(48.0, 5.4, "px162047", 1), text: "POR LEI" }, // "por lei você já poderia"
      { ...B(54.8, 4.75, "px159678"), hold: true }, // "sem trocar de concessionária" → técnicos de capacete
      B(59.1, 4.3, "u-acordo2"), // "sem burocracia… não precisa pagar nada" → aperto de mão
      B(74.3, 5.4, "u-aprovado", 0, "40% 50%"), // "se for aprovado… cadastramos sua conta" → homem comemorando no celular
      B(82.3, 4.2, "u-atendente"), // "continue fazendo a avaliação" → atendente no telefone
    ],
  },
} satisfies Record<string, Cfg>;

export const durationOf = (cfg: Cfg) => Math.round((cfg.trim.end - cfg.trim.start) * FPS);

// Banner fixo: flutua de leve, tem um reflexo de luz de tempos em tempos e
// dá um "soco" discreto nos momentos-chave
const Banner: React.FC<{ b: NonNullable<Cfg["banner"]> }> = ({ b }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const punch = Math.max(0, ...b.hits.map((h) => interpolate(t - h, [0, 0.1, 0.6], [0, 0.08, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const sweep = interpolate(frame % 120, [0, 30], [-30, 130], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const src = staticFile(b.src);
  const h = b.width * b.aspect;
  return (
    <div
      style={{
        position: "absolute",
        left: (1080 - b.width) / 2,
        top: b.top + Math.sin(frame / 20) * 5,
        width: b.width,
        height: h,
        transform: `scale(${1 + punch})`,
        filter: "drop-shadow(0 14px 26px rgba(0,0,0,.55))",
      }}
    >
      <Img src={src} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          WebkitMaskImage: `url(${src})`,
          WebkitMaskSize: "100% 100%",
          maskImage: `url(${src})`,
          maskSize: "100% 100%",
          background: `linear-gradient(105deg, rgba(255,255,255,0) ${sweep - 10}%, rgba(255,255,255,.6) ${sweep}%, rgba(255,255,255,0) ${sweep + 10}%)`,
          mixBlendMode: "screen",
        }}
      />
    </div>
  );
};

const Icon: React.FC<{ d: string; size: number; color?: string; width?: number }> = ({ d, size, color = "#fff", width = 2.4 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

// Ícone que entra girando ao lado da cabeça, no momento da fala
const PopIcon: React.FC<{ p: Pop; face: { x: number; y: number } }> = ({ p, face }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / FPS;
  if (t < p.from || t >= p.to) return null;
  const k = spring({ frame: frame - Math.round(p.from * FPS), fps, config: { damping: 10, stiffness: 190 } });
  const out = interpolate(t, [p.to - 0.2, p.to], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const size = 170;
  return (
    <div
      style={{
        position: "absolute",
        left: Math.min(1080 - size - 20, Math.max(20, face.x + p.side * 350 - size / 2)),
        top: face.y - 40 - size / 2 + Math.sin(frame / 9) * 6,
        width: size,
        height: size,
        borderRadius: "50%",
        background: p.bg,
        border: "6px solid #fff",
        boxShadow: "0 16px 40px rgba(0,0,0,.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: out,
        transform: `scale(${k * (0.8 + 0.2 * out)}) rotate(${(1 - k) * p.side * 80}deg)`,
      }}
    >
      {p.icon ? (
        <Icon d={p.icon} size={92} width={p.icon === I.alert ? 3.6 : 2.4} />
      ) : (
        <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 70, color: "#fff", letterSpacing: "-0.04em" }}>
          {p.label}
          <div style={{ fontSize: 22, marginTop: -8, textAlign: "center", letterSpacing: "0.1em" }}>DIAS</div>
        </div>
      )}
    </div>
  );
};

// Seta amarela pulando
const Seta: React.FC<{ a: NonNullable<Cfg["arrow"]> }> = ({ a }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / FPS;
  if (t < a.from || t >= a.to) return null;
  const k = spring({ frame: frame - Math.round(a.from * FPS), fps, config: { damping: 12 } });
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: a.top + Math.abs(Math.sin(frame / 5)) * 18,
        display: "flex",
        justifyContent: "center",
        opacity: k,
        filter: "drop-shadow(0 8px 16px rgba(0,0,0,.6))",
      }}
    >
      <Icon d={I.down} size={130} color="#ffd60a" width={3.2} />
    </div>
  );
};

// Clipe de cobertura: entra e sai com esmaecimento suave, nas cores originais

// Conta de luz ilustrativa (fictícia, sem marca de distribuidora)
const ContaCard: React.FC<{ kind: string; at: number }> = ({ kind, at }) => {
  const t = useCurrentFrame() / FPS - at;
  const lines: [string, string][] = [
    ["Consumo (kWh)", "R$ 268,40"],
    ["Bandeira tarifária", "R$ 41,70"],
    ["ICMS", "R$ 89,15"],
    ["PIS / COFINS", "R$ 27,35"],
    ["Iluminação pública", "R$ 31,30"],
  ];
  const total = 458.9;
  const shown = kind === "alta" ? interpolate(t, [0.2, 1.8], [189.9, total], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : total;
  const hi = (i: number) => kind === "tarifas" && i >= 1 && t > 0.5 + (i - 1) * 0.35;
  const desc = kind === "desconto" ? interpolate(t, [0.6, 1.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const brl = (v: number) => "R$ " + v.toFixed(2).replace(".", ",");
  return (
    <AbsoluteFill style={{ background: "linear-gradient(160deg,#e9efe6,#cfd8cc)", alignItems: "center", paddingTop: 420 }}>
      <div style={{ width: 860, background: "#fff", borderRadius: 18, boxShadow: "0 30px 80px rgba(0,0,0,.35)", padding: "48px 56px", fontFamily: "Arial, sans-serif", color: "#222", transform: `scale(1.15) rotate(${interpolate(t, [0, 3], [-2.5, -1])}deg)` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "4px solid #f2b705", paddingBottom: 18 }}>
          <div style={{ fontSize: 44, fontWeight: 900 }}>⚡ CONTA DE ENERGIA</div>
          <div style={{ fontSize: 26, color: "#666" }}>Ref. 11/2026</div>
        </div>
        <div style={{ fontSize: 26, color: "#777", margin: "18px 0 10px" }}>Cliente: ************ · Instalação: *******</div>
        {lines.map(([k, v], i) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 36, padding: "14px 12px", borderRadius: 8, background: hi(i) ? "#ffe0dc" : "transparent", color: hi(i) ? "#c0261a" : "#222", fontWeight: hi(i) ? 800 : 400 }}>
            <span>{k}</span><span>{v}</span>
          </div>
        ))}
        {desc > 0 && (
          <div style={{ opacity: desc, transform: `scale(${0.9 + desc * 0.1})`, display: "flex", justifyContent: "space-between", fontSize: 38, padding: "14px 12px", borderRadius: 8, background: "#dff5e3", color: "#1b8a3a", fontWeight: 900 }}>
            <span>Desconto energia limpa</span><span>- R$ 68,80</span>
          </div>
        )}
        <div style={{ marginTop: 22, background: kind === "desconto" ? "#1b8a3a" : "#c0261a", color: "#fff", borderRadius: 12, padding: "22px 26px", display: "flex", justifyContent: "space-between", fontSize: 46, fontWeight: 900 }}>
          <span>TOTAL A PAGAR</span><span>{brl(kind === "desconto" ? total - 68.8 * desc : shown)}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// bandeira do estado quando ele fala o nome
const Bandeira: React.FC<{ f: { at: number; dur: number; src: string } }> = ({ f }) => {
  const t = useCurrentFrame() / FPS - f.at;
  if (t < 0 || t > f.dur) return null;
  const sc = interpolate(t, [0, 0.35], [0.4, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.8)) });
  const o = interpolate(t, [0, 0.2, f.dur - 0.3, f.dur], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const wave = Math.sin(t * 5) * 3;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Img src={staticFile(f.src)} style={{ position: "absolute", left: 50, top: 70, width: 300, borderRadius: 10, border: "6px solid #fff", boxShadow: "0 16px 40px rgba(0,0,0,.45)", transformOrigin: "top left", transform: `scale(${sc}) rotate(${wave}deg)` }} />
    </AbsoluteFill>
  );
};

const BRoll: React.FC<{ b: NonNullable<Cfg["broll"]>[number] }> = ({ b }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  if (t < b.at || t >= b.at + b.dur) return null;
  const o = b.hold ? interpolate(t, [b.at, b.at + 0.45], [0, 1], { extrapolateRight: "clamp" }) : interpolate(t, [b.at, b.at + 0.45, b.at + b.dur - 0.45, b.at + b.dur], [0, 1, 1, 0], {
    easing: Easing.inOut(Easing.ease),
  });
  const z = interpolate(t, [b.at, b.at + b.dur], [1.02, 1.08]);
  if (b.src === "broll/none.mp4") {
    return (
      <AbsoluteFill style={{ opacity: o, alignItems: "center", paddingTop: 1180 }}>
        <div style={{ fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, fontSize: 130, color: "#fff", background: "#1b8a3a", padding: "10px 44px", borderRadius: 20, boxShadow: "0 20px 60px rgba(0,0,0,.5)", transform: `scale(${interpolate(t - b.at, [0.15, 0.45], [0.6, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(2)) })})` }}>
          {b.text}
        </div>
      </AbsoluteFill>
    );
  }
  if (b.src.startsWith("broll/conta:")) {
    return (
      <AbsoluteFill style={{ opacity: o, transform: `scale(${z})` }}>
        <ContaCard kind={b.src.slice(12, -4)} at={b.at} />
      </AbsoluteFill>
    );
  }
  if (b.src.endsWith(".jpg")) {
    // matéria inteira legível sobre o fundo desfocado
    return (
      <AbsoluteFill style={{ opacity: o, background: "#0d1a2e" }}>
        <Img src={staticFile(b.src)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(40px) brightness(.5)", transform: "scale(1.2)" }} />
        <Img src={staticFile(b.src)} style={{ position: "absolute", left: 60, top: 225, width: 960, borderRadius: 18, boxShadow: "0 30px 80px rgba(0,0,0,.6)", transform: `scale(${interpolate(t, [b.at, b.at + b.dur], [1, 1.04])})` }} />
      </AbsoluteFill>
    );
  }
  if (b.src.endsWith(".png")) {
    return (
      <AbsoluteFill style={{ opacity: o }}>
        <Img src={staticFile(b.src)} style={{ width: "100%", height: "100%", transform: `scale(${z})` }} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ opacity: o, background: b.bg ?? "#000" }}>
      <Sequence from={Math.round(b.at * FPS)} layout="none">
        <OffthreadVideo
          src={staticFile(b.src)}
          trimBefore={Math.round((b.skip ?? 0) * FPS)}
          muted
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: b.pos === "pan" ? `${interpolate(t, [b.at, b.at + b.dur], [10, 90])}% 50%` : b.pos,
            transform: `scale(${z * (b.shrink ?? 1)})`,
          }}
        />
      </Sequence>
      {b.text && (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: 380 }}>
          <div style={{ fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, fontSize: 130, color: "#fff", background: "#1b8a3a", padding: "10px 44px", borderRadius: 20, boxShadow: "0 20px 60px rgba(0,0,0,.5)", transform: `scale(${interpolate(t - b.at, [0.15, 0.45], [0.6, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(2)) })})` }}>
            {b.text}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// Zoom rápido que volta devagar
const useZoom = (punches: number[] = []) => {
  const t = useCurrentFrame() / FPS;
  return 1 + Math.max(0, ...punches.map((p) => interpolate(t - p, [0, 0.1, 0.9], [0, 0.06, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
};

const Legenda: React.FC<{ captions: Caption[]; top?: number; hl?: string }> = ({ captions, top = 1440, hl = "#ffd60a" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / FPS;
  const chunk = captions.find((c) => t >= c.start && t < c.end);
  if (!chunk) return null;
  const pop = spring({ frame: frame - Math.round(chunk.start * FPS), fps, config: { damping: 14, stiffness: 220 } });
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        columnGap: 22,
        transform: `scale(${0.85 + 0.15 * pop})`,
        opacity: Math.min(1, pop * 2),
      }}
    >
      {chunk.words.map((w, i) => {
        // palavra sendo falada agora fica em amarelo
        const active = t >= w.s && (i === chunk.words.length - 1 || t < chunk.words[i + 1].s);
        return (
          <span
            key={i}
            style={{
              fontFamily: SANS,
              fontWeight: 800,
              fontSize: 78,
              lineHeight: 1.15,
              textTransform: "uppercase",
              letterSpacing: "-0.02em",
              color: active ? hl : "#ffffff",
              WebkitTextStroke: "12px rgba(0,0,0,.9)",
              paintOrder: "stroke fill",
              textShadow: "0 8px 24px rgba(0,0,0,.5)",
            }}
          >
            {w.t}
          </span>
        );
      })}
    </div>
  );
};

const Conteudo: React.FC<{ cfg: Cfg }> = ({ cfg }) => {
  const zoom = useZoom(cfg.punches);
  const face = cfg.face
    ? { x: median(cfg.face.map((r) => r[1])), y: median(cfg.face.map((r) => r[2])) }
    : { x: 540, y: 600 };
  return (
  <AbsoluteFill style={{ background: "#000" }}>
    <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: "50% 30%" }}>
      <OffthreadVideo src={staticFile(cfg.video)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </AbsoluteFill>
    {cfg.broll?.map((b) => (
      <BRoll key={b.at} b={b} />
    ))}
    <Img src={staticFile(cfg.logo.src)} style={{ position: "absolute", ...cfg.logo.style }} />
    {cfg.flag && <Bandeira f={cfg.flag} />}
    {cfg.pops?.map((p) => (
      <PopIcon key={p.from} p={p} face={face} />
    ))}
    {cfg.banner && <Banner b={cfg.banner} />}
    {cfg.arrow && <Seta a={cfg.arrow} />}
    <Legenda captions={cfg.captions} top={cfg.captionTop} hl={cfg.captionColor} />
    {cfg.pops?.map((p) => (
      <Sequence key={`s${p.from}`} from={Math.round(p.from * FPS)}>
        <Audio src={staticFile("esclarece/pop.wav")} volume={0.35} />
      </Sequence>
    ))}
    {cfg.arrow && (
      <Sequence from={Math.round((cfg.arrow.from - 0.15) * FPS)}>
        <Audio src={staticFile("esclarece/whoosh.wav")} volume={0.3} />
      </Sequence>
    )}
    {/* trilha bem baixinha, por baixo da fala, sumindo no último segundo */}
    {cfg.music && (
    <Audio
      src={staticFile(cfg.music.src)}
      volume={(f) =>
        cfg.music!.volume *
        interpolate(f / FPS, [cfg.trim.end - 1, cfg.trim.end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      }
    />
    )}
  </AbsoluteFill>
  );
};

// Com `from` negativo, tudo dentro da Sequence enxerga o tempo do vídeo
// original, então as legendas continuam sincronizadas depois do corte
export const DepoimentoAd: React.FC<{ id: keyof typeof CFGS | keyof typeof CFGS_DARK }> = ({ id }) => {
  const cfg: Cfg = id in CFGS_DARK ? CFGS_DARK[id as keyof typeof CFGS_DARK] : CFGS[id as keyof typeof CFGS];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={-Math.round(cfg.trim.start * FPS)}>
        <Conteudo cfg={cfg} />
      </Sequence>
    </AbsoluteFill>
  );
};
