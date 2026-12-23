import { CadastroTela } from "./CadastroTela";
import { Composition } from "remotion";
import { AllureAd, AD_DURATION } from "./AllureAd";
import { NfcAd, NFC_DURATION } from "./NfcAd";
import { CFGS, CFGS_DARK, DepoimentoAd, durationOf } from "./DepoimentoAd";
import { LimpamosAd, LIMPAMOS_DURATION } from "./LimpamosAd";
import { EsclareceAd, ESCLARECE_DURATION } from "./EsclareceAd";
import { LegendaAd, LEGENDA_DURATION, Legenda2Ad, LEGENDA2_DURATION } from "./LegendaAd";

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <Composition id="CadastroTela" component={CadastroTela} durationInFrames={165} fps={30} width={720} height={1440} />
    <Composition
      id="DepoimentoAd"
      component={DepoimentoAd}
      defaultProps={{ id: "joao" as const }}
      durationInFrames={durationOf(CFGS.joao)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="DezembroAd"
      component={DepoimentoAd}
      defaultProps={{ id: "dezembro" as const }}
      durationInFrames={durationOf(CFGS.dezembro)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde4Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde4" as const }}
      durationInFrames={durationOf(CFGS.verde4)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde5Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde5" as const }}
      durationInFrames={durationOf(CFGS.verde5)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde7Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde7" as const }}
      durationInFrames={durationOf(CFGS.verde7)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde8Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde8" as const }}
      durationInFrames={durationOf(CFGS.verde8)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde9Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde9" as const }}
      durationInFrames={durationOf(CFGS.verde9)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde10Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde10" as const }}
      durationInFrames={durationOf(CFGS.verde10)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde11Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde11" as const }}
      durationInFrames={durationOf(CFGS.verde11)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde12Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde12" as const }}
      durationInFrames={durationOf(CFGS.verde12)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde13Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde13" as const }}
      durationInFrames={durationOf(CFGS.verde13)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde14Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde14" as const }}
      durationInFrames={durationOf(CFGS.verde14)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde6Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde6" as const }}
      durationInFrames={durationOf(CFGS.verde6)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde5DarkAd"
      component={DepoimentoAd}
      defaultProps={{ id: "verde5dark" as const }}
      durationInFrames={durationOf(CFGS_DARK.verde5dark)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde6DarkAd"
      component={DepoimentoAd}
      defaultProps={{ id: "verde6dark" as const }}
      durationInFrames={durationOf(CFGS_DARK.verde6dark)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde1Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde1" as const }}
      durationInFrames={durationOf(CFGS.verde1)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde2Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde2" as const }}
      durationInFrames={durationOf(CFGS.verde2)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Verde3Ad"
      component={DepoimentoAd}
      defaultProps={{ id: "verde3" as const }}
      durationInFrames={durationOf(CFGS.verde3)}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="LimpamosAd"
      component={LimpamosAd}
      defaultProps={{ versao: "solucoes" as const }}
      durationInFrames={LIMPAMOS_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="AssessoriaAd"
      component={LimpamosAd}
      defaultProps={{ versao: "assessoria" as const }}
      durationInFrames={LIMPAMOS_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="MamaeAd"
      component={LimpamosAd}
      defaultProps={{ versao: "mamae" as const }}
      durationInFrames={LIMPAMOS_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Legenda2Ad"
      component={Legenda2Ad}
      durationInFrames={LEGENDA2_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="LegendaAd"
      component={LegendaAd}
      durationInFrames={LEGENDA_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="EsclareceAd"
      component={EsclareceAd}
      durationInFrames={ESCLARECE_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="NfcAd"
      component={NfcAd}
      defaultProps={{ voz: "" }}
      durationInFrames={NFC_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="AllureAd"
      component={AllureAd}
      durationInFrames={AD_DURATION}
      fps={30}
      width={1080}
      height={1920}
    />
    </>
  );
};
