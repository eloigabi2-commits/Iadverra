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
} satisfies Record<string, Cfg>;

export const durationOf = (cfg: Cfg) => Math.round((cfg.trim.end - cfg.trim.start) * FPS);

const Legenda: React.FC<{ captions: Caption[] }> = ({ captions }) => {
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
        top: 1440,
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

const Conteudo: React.FC<{ cfg: Cfg }> = ({ cfg }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <OffthreadVideo src={staticFile(cfg.video)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    <Img src={staticFile(cfg.logo.src)} style={{ position: "absolute", ...cfg.logo.style }} />
    <Legenda captions={cfg.captions} />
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
