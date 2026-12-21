import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, Easing } from "remotion";

// Tela de cadastro iGreen para aparecer dentro do celular (dados fictícios)
const FPS = 30;
const campos: [string, string][] = [
  ["Nome completo", "Maria da Silva"],
  ["CPF", "***.***.***-**"],
  ["Conta de energia", "foto_conta.jpg ✓"],
];

export const CadastroTela: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const ok = interpolate(t, [3.6, 4.0], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(2)) });
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#f4fbf2,#ffffff)", fontFamily: "Arial, sans-serif", padding: "70px 50px", alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile("verde/logo-verde.png")} style={{ width: 150 }} />
      <div style={{ fontSize: 50, fontWeight: 900, color: "#1b8a3a", margin: "26px 0 6px" }}>Cadastro iGreen</div>
      <div style={{ fontSize: 30, color: "#666", marginBottom: 40 }}>Desconto na conta de luz</div>
      {campos.map(([k, v], i) => {
        const start = 0.4 + i * 1.0;
        const n = Math.floor(interpolate(t, [start, start + 0.8], [0, v.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
        const ativo = t > start && t < start + 1.0;
        return (
          <div key={k} style={{ width: "100%", marginBottom: 30 }}>
            <div style={{ fontSize: 28, color: "#555", marginBottom: 10 }}>{k}</div>
            <div style={{ fontSize: 38, padding: "22px 24px", borderRadius: 16, border: `4px solid ${ativo ? "#1b8a3a" : "#d6e3d3"}`, background: "#fff", color: "#222", minHeight: 46, lineHeight: "46px" }}>
              {v.slice(0, n)}
              {ativo && <span style={{ color: "#1b8a3a" }}>|</span>}
            </div>
          </div>
        );
      })}
      <div style={{ width: "100%", marginTop: 20, background: t > 3.3 ? "#146b2d" : "#1b8a3a", color: "#fff", borderRadius: 18, padding: 28, textAlign: "center", fontSize: 40, fontWeight: 900 }}>
        CADASTRAR
      </div>
      {ok > 0 && (
        <AbsoluteFill style={{ background: `rgba(27,138,58,${0.96 * Math.min(1, ok)})`, alignItems: "center", justifyContent: "center", color: "#fff", textAlign: "center" }}>
          <div style={{ transform: `scale(${ok})`, fontSize: 200 }}>✅</div>
          <div style={{ fontSize: 60, fontWeight: 900, marginTop: 30 }}>Cadastro aprovado!</div>
          <div style={{ fontSize: 40, marginTop: 16 }}>Desconto ativado ⚡</div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
