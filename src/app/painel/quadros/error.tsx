"use client";

import { useEffect } from "react";
import Link from "next/link";

// Falha ao abrir ou trocar de quadro (banco fora do ar, conexão caiu): tela de
// recuperação em vez da página de erro, com tentar de novo e volta aos quadros
export default function ErroDoQuadro({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1f1f21] px-6 text-[#cecfd2]">
      <div className="max-w-md text-center">
        <p className="text-lg font-semibold">Não deu para carregar este quadro.</p>
        <p className="mt-2 text-sm text-[#a9abaf]">
          A conexão com o servidor falhou. Seus dados não foram perdidos: tente de novo em alguns segundos.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={() => unstable_retry()} className="rounded-[3px] bg-[#579dff] px-4 py-2 font-medium text-[#1d2125]">
            Tentar de novo
          </button>
          <Link href="/painel/quadros" className="rounded-[3px] bg-[#a1bdd914] px-4 py-2 font-medium hover:bg-[#a6c5e229]">
            Ver todos os quadros
          </Link>
        </div>
      </div>
    </div>
  );
}
