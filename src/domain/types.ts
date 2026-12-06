export const STATUS_GERAL_LIST = [
  'Não iniciado',
  'Em andamento',
  'Aguardando aprovação',
  'Aguardando material',
  'Parado',
  'Em retrabalho',
  'Concluído',
  'Atrasado',
] as const;

export type StatusGeral = (typeof STATUS_GERAL_LIST)[number];

export const ETAPAS_PROCESSO = [
  'Pedido recebido',
  'Briefing conferido',
  'Arte recebida',
  'Layout em elaboração',
  'Layout enviado para aprovação',
  'Acompanhamento de alterações',
  'Layout aprovado',
  'Ficha visual liberada',
  'Compra de material',
  'Material recebido',
  'Modelagem/ficha técnica',
  'Corte',
  'Costura/montagem',
  'Personalização',
  'Acabamento',
  'Controle de qualidade',
  'Conferência visual final',
  'Embalagem',
  'Entrega',
] as const;

export type EtapaProcesso = (typeof ETAPAS_PROCESSO)[number];

export interface MacroFase {
  id: string;
  nome: string;
  etapas: readonly EtapaProcesso[];
}

export const MACRO_FASES: readonly MacroFase[] = [
  {
    id: 'comercial',
    nome: '1. Comercial e Briefing',
    etapas: ['Pedido recebido', 'Briefing conferido'],
  },
  {
    id: 'visual',
    nome: '2. Arte e Layout Visual',
    etapas: [
      'Arte recebida',
      'Layout em elaboração',
      'Layout enviado para aprovação',
      'Acompanhamento de alterações',
      'Layout aprovado',
      'Ficha visual liberada',
    ],
  },
  {
    id: 'confeccao',
    nome: '3. Suprimentos e Confecção',
    etapas: [
      'Compra de material',
      'Material recebido',
      'Modelagem/ficha técnica',
      'Corte',
      'Costura/montagem',
      'Personalização',
      'Acabamento',
    ],
  },
  {
    id: 'expedicao',
    nome: '4. Qualidade e Expedição',
    etapas: [
      'Controle de qualidade',
      'Conferência visual final',
      'Embalagem',
      'Entrega',
    ],
  },
];

export const ETAPAS_VISUAIS = [
  {
    etapa: 'Arte recebida',
    observacao: 'Controle na aba Layouts',
  },
  {
    etapa: 'Layout em elaboração',
    observacao: 'Acompanhar evolução',
  },
  {
    etapa: 'Layout enviado para aprovação',
    observacao: 'Cobrar retorno do cliente',
  },
  {
    etapa: 'Acompanhamento de alterações',
    observacao: 'Registrar ajustes de arte/layout',
  },
  {
    etapa: 'Layout aprovado',
    observacao: 'Liberar ficha visual',
  },
  {
    etapa: 'Ficha visual liberada',
    observacao: 'Produção pode consultar referência',
  },
  {
    etapa: 'Conferência visual final',
    observacao: 'Comparar peça pronta com layout',
  },
] as const;

export type EtapaVisual = (typeof ETAPAS_VISUAIS)[number]['etapa'];

export type RiscoPrazo = 'Atrasado' | 'Risco' | 'No prazo';

export interface DeliveryDeadlineSummary {
  risco: RiscoPrazo;
  daysRemaining: number;
  isOverdue: boolean;
  label: string;
}

export interface StageStagnationInfo {
  enteredAt: string;
  hoursInStage: number;
  isStalled: boolean;
  label: string;
}

export type StatusLayout = 'Pendente' | 'Em elaboração' | 'Aprovado' | 'Ajuste solicitado';

export interface StageHistoryEntry {
  etapa: EtapaProcesso;
  enteredAt: string;
  responsavel: string;
  nota?: string;
}

export interface LayoutAnexo {
  name: string;
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface LayoutControle {
  id: string;
  pedidoId: string;
  etapaVisual: EtapaVisual;
  statusLayout: StatusLayout;
  linkArteOriginal: string;
  linkMockup: string;
  arteAnexo?: LayoutAnexo | null;
  mockupAnexo?: LayoutAnexo | null;
  bloqueiaProducao: boolean;
  divergenciaVisual: boolean;
  notaDivergencia?: string;
  versao: string;
  aprovadoEm?: string;
  atualizadoEm: string;
}

export interface PedidoProducao {
  id: string;
  codigo: string;
  cliente: string;
  produto: string;
  tecidoCor: string;
  responsavel: string;
  status: StatusGeral;
  etapaAtual: EtapaProcesso;
  pecasPrevistas: number;
  pecasConcluidas: number;
  taxaAprovacaoQc: number | null; // 0-100 when inspected, null if not yet in QC/concluded
  dataEntrada: string; // YYYY-MM-DD
  prazoEntrega: string; // YYYY-MM-DD
  observacoes: string;
  layout: LayoutControle;
  historicoEtapas: StageHistoryEntry[];
  atualizadoEm: string;
}

export interface RetrabalhoRegistro {
  id: string;
  pedidoId: string;
  codigoPedido: string;
  cliente: string;
  etapaOrigem: EtapaProcesso;
  causaRaiz: string;
  pecasAfetadas: number;
  responsavelCorrecao: string;
  status: 'Aberto' | 'Resolvido';
  criadoEm: string;
  resolvidoEm?: string;
}

export type TipoAlteracao = 'Arte' | 'Layout' | 'Arte e Layout';
export type OrigemAlteracao = 'Manual' | 'Automático';

export interface AlteracaoProducao {
  id: string;
  pedidoId: string;
  codigoPedido: string;
  cliente: string;
  tipo: TipoAlteracao;
  origem: OrigemAlteracao;
  versaoAnterior: string;
  versaoNova: string;
  descricao: string;
  responsavel: string;
  etapaNoMomento: EtapaProcesso;
  movidoParaAcompanhamento: boolean;
  criadoEm: string;
}

export interface ResumoItem<T extends string> {
  label: T;
  qtd: number;
  percent: number;
}

export interface AtencaoItem {
  id: string;
  verificar: string;
  criterio: string;
  qtd: number;
  acaoSugerida: string;
  targetTab: 'pedidos' | 'layouts' | 'alteracoes' | 'retrabalhos';
  filterPreset: string;
}

export interface ResumoVisualItem {
  etapa: EtapaVisual;
  qtd: number;
  percent: number;
  observacao: string;
}

export interface DashboardMetrics {
  pedidosAbertos: number;
  pedidosAtrasados: number;
  pedidosEmRisco: number;
  pedidosParados48h: number;
  aguardandoMaterial: number;
  retrabalhosAbertos: number;
  aprovacaoMedia: number;
  pecasPrevistas: number;
  pecasConcluidas: number;
  percentualPecasConcluidas: number;
  resumoStatus: ResumoItem<StatusGeral>[];
  resumoEtapas: ResumoItem<EtapaProcesso>[];
  atencaoPedidos: AtencaoItem[];
  layoutsPendentes: number;
  layoutsAprovados: number;
  bloqueadosPorLayout: number;
  divergenciasVisuais: number;
  alteracoesRegistradas: number;
  emAcompanhamentoAlteracoes: number;
  atencaoVisual: AtencaoItem[];
  resumoEtapasVisuais: ResumoVisualItem[];
}

export type AppTab = 'painel' | 'pedidos' | 'esteira' | 'layouts' | 'alteracoes' | 'retrabalhos';

export interface OrderFormInput {
  codigo: string;
  cliente: string;
  produto: string;
  tecidoCor: string;
  responsavel: string;
  status: StatusGeral;
  etapaAtual: EtapaProcesso;
  pecasPrevistas: number;
  pecasConcluidas: number;
  prazoEntrega: string;
  observacoes: string;
  linkArteOriginal: string;
  linkMockup: string;
  arteAnexo?: LayoutAnexo | null;
  mockupAnexo?: LayoutAnexo | null;
  statusLayout: StatusLayout;
  bloqueiaProducao: boolean;
  divergenciaVisual: boolean;
}
