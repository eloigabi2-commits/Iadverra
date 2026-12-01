export type EtiquetaDados = { id: string; nome: string; cor: string };
export type MembroDados = { id: string; nome: string };
// "link" é o endereço externo (anexo de link ou arquivo que ficou só no Trello); sem ele, o arquivo está no banco
export type AnexoDados = { id: string; nome: string; mime: string; tamanho: number; link: string | null; criadoEm: string };
export type ItemDados = { id: string; nome: string; feito: boolean; pos: number };
export type ChecklistDados = { id: string; nome: string; pos: number; itens: ItemDados[] };

// O quadro carrega só o resumo de cada cartão (como o Trello), para aguentar milhares;
// descrição, anexos e checklists vêm ao abrir o cartão (DetalhesCartao)
export type CartaoDados = {
  id: string;
  titulo: string;
  pos: number;
  concluido: boolean;
  arquivado: boolean;
  inicio: string | null;
  entrega: string | null;
  capaAnexoId: string | null;
  // a capa é uma imagem guardada no app (as que ficaram só no Trello não aparecem)
  capaImagem: boolean;
  capaCor: string | null;
  capaCheia: boolean;
  etiquetaIds: string[];
  membroIds: string[];
  temDescricao: boolean;
  anexos: number;
  itens: number;
  itensFeitos: number;
  comentarios: number;
  criadoEm: string;
};
export type DetalhesCartao = { descricao: string; anexos: AnexoDados[]; checklists: ChecklistDados[] };

export type ListaDados = { id: string; nome: string; pos: number; cor: string | null; arquivada: boolean; cartoes: CartaoDados[] };
export type QuadroDados = {
  id: string;
  nome: string;
  descricao: string;
  cor: string;
  etiquetas: EtiquetaDados[];
  membros: MembroDados[];
  listas: ListaDados[];
};
export type QuadroResumo = { id: string; nome: string; cor: string };
