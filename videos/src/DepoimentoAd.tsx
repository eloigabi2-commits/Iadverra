import React from "react";
import {
  AbsoluteFill,
  Audio,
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
import CAPTIONS_DEZ from "./dezembro-captions.json";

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
  music: { src: string; volume: number };
  // altura da legenda (padrão 1440); sobe quando há banner embaixo
  captionTop?: number;
  // zooms rápidos em poucas palavras de impacto (s)
  punches?: number[];
  // banner fixo embaixo o vídeo todo; pulsa nos momentos de `hits` (s)
  banner?: { src: string; top: number; width: number; aspect: number; hits: number[] };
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
  // promoção de dezembro (Esclarece Soluções), com o banner de fim de ano
  dezembro: {
    video: "dezembro/original.mov",
    captions: CAPTIONS_DEZ,
    trim: { start: 1.0, end: 70.1 },
    logo: {
      src: "legenda/logo-esclarece.png",
      style: { top: 70, right: 50, width: 130, opacity: 0.85, filter: "drop-shadow(0 4px 10px rgba(0,0,0,.45))" },
    },
    music: { src: "dezembro/musica.wav", volume: 0.13 },
    captionTop: 1180,
    punches: [2.38, 40.8, 62.22],
    banner: { src: "dezembro/banner-dezembro.png", top: 1440, width: 1040, aspect: 600 / 1594, hits: [40.8, 62.22, 65.36] },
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

// Zoom rápido que volta devagar
const useZoom = (punches: number[] = []) => {
  const t = useCurrentFrame() / FPS;
  return 1 + Math.max(0, ...punches.map((p) => interpolate(t - p, [0, 0.1, 0.9], [0, 0.06, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
};

const Legenda: React.FC<{ captions: Caption[]; top?: number }> = ({ captions, top = 1440 }) => {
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
              color: active ? "#ffd60a" : "#ffffff",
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
  return (
  <AbsoluteFill style={{ background: "#000" }}>
    <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: "50% 30%" }}>
      <OffthreadVideo src={staticFile(cfg.video)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </AbsoluteFill>
    <Img src={staticFile(cfg.logo.src)} style={{ position: "absolute", ...cfg.logo.style }} />
    {cfg.banner && <Banner b={cfg.banner} />}
    <Legenda captions={cfg.captions} top={cfg.captionTop} />
    {/* trilha bem baixinha, por baixo da fala, sumindo no último segundo */}
    <Audio
      src={staticFile(cfg.music.src)}
      volume={(f) =>
        cfg.music.volume *
        interpolate(f / FPS, [cfg.trim.end - 1, cfg.trim.end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      }
    />
  </AbsoluteFill>
  );
};

// Com `from` negativo, tudo dentro da Sequence enxerga o tempo do vídeo
// original, então as legendas continuam sincronizadas depois do corte
export const DepoimentoAd: React.FC<{ id: keyof typeof CFGS }> = ({ id }) => {
  const cfg = CFGS[id];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={-Math.round(cfg.trim.start * FPS)}>
        <Conteudo cfg={cfg} />
      </Sequence>
    </AbsoluteFill>
  );
};
