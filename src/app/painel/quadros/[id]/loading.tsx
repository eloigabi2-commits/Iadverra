// Enquanto o quadro carrega (ao abrir ou trocar de quadro): o esqueleto das listas, como no Trello
export default function CarregandoQuadro() {
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#1f1f21]">
      <div className="h-12 shrink-0 border-b border-[#a6c5e229]" />
      <div className="flex flex-1 flex-col" style={{ background: "linear-gradient(135deg, #0c66e4 0%, #37b4c3 100%)" }}>
        <div className="h-14 shrink-0 bg-black/25" />
        <div className="flex gap-3 p-3">
          {[180, 260, 120].map((altura, i) => (
            <div key={i} className="w-[272px] shrink-0 animate-pulse rounded-xl bg-black/30" style={{ height: altura }} />
          ))}
        </div>
      </div>
    </div>
  );
}
