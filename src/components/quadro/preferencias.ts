"use client";

import { useSyncExternalStore } from "react";

// Preferências que o Trello guarda por pessoa (tema, etiquetas abertas, listas
// recolhidas, favorito): aqui ficam no navegador de quem usa o painel
const EVENTO_PREFERENCIA = "tq-preferencia";

function lerPreferencia(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravarPreferencia(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // modo privado sem armazenamento: a preferência vale só até recarregar
  }
  window.dispatchEvent(new Event(EVENTO_PREFERENCIA));
}

function assinarPreferencias(aviso: () => void) {
  window.addEventListener("storage", aviso);
  window.addEventListener(EVENTO_PREFERENCIA, aviso);
  return () => {
    window.removeEventListener("storage", aviso);
    window.removeEventListener(EVENTO_PREFERENCIA, aviso);
  };
}

export function usePreferencia(chave: string, padrao: string): [string, (v: string) => void] {
  const valor = useSyncExternalStore(assinarPreferencias, () => lerPreferencia(chave) ?? padrao, () => padrao);
  return [valor, (v: string) => gravarPreferencia(chave, v)];
}

function assinarTemaDoSistema(aviso: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", aviso);
  return () => mq.removeEventListener("change", aviso);
}

export function useTemaEscuro(): [string, (v: string) => void, boolean] {
  const [tema, setTema] = usePreferencia("tq-tema", "sistema");
  const sistemaEscuro = useSyncExternalStore(
    assinarTemaDoSistema,
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => false,
  );
  return [tema, setTema, tema === "escuro" || (tema === "sistema" && sistemaEscuro)];
}
