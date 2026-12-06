import {
  ETAPAS_PROCESSO,
  ETAPAS_VISUAIS,
  STATUS_GERAL_LIST,
  type AlteracaoProducao,
  type DashboardMetrics,
  type DeliveryDeadlineSummary,
  type EtapaProcesso,
  type EtapaVisual,
  type LayoutControle,
  type OrderFormInput,
  type PedidoProducao,
  type RetrabalhoRegistro,
  type RiscoPrazo,
  type StageStagnationInfo,
} from './types';

export const LAYOUT_GATE_STAGE_INDEX = ETAPAS_PROCESSO.indexOf('Acompanhamento de alterações');
export const STAGNATION_THRESHOLD_HOURS = 48;
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB raw limit before compression
export const MAX_DOCUMENT_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB limit for PDF/documents in localStorage

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
] as const;

export const ATTACHMENT_FILE_ACCEPT =
  'image/*,.pdf,application/pdf,.doc,.docx,.xls,.xlsx';

export function hasOriginalArt(
  layout: Pick<LayoutControle, 'linkArteOriginal' | 'arteAnexo'>
): boolean {
  return Boolean(layout.arteAnexo?.dataUrl || layout.linkArteOriginal.trim());
}

export function hasMockupLayout(
  layout: Pick<LayoutControle, 'linkMockup' | 'mockupAnexo'>
): boolean {
  return Boolean(layout.mockupAnexo?.dataUrl || layout.linkMockup.trim());
}

export function isImageAttachment(file: { mimeType: string; name: string }): boolean {
  return (
    file.mimeType.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|svg)$/i.test(file.name)
  );
}

export function isPdfAttachment(file: { mimeType: string; name: string }): boolean {
  return file.mimeType === 'application/pdf' || /\.pdf$/i.test(file.name);
}

export function getAttachmentExtensionLabel(file: { mimeType: string; name: string }): string {
  if (isPdfAttachment(file)) return 'PDF';
  const match = file.name.match(/\.([a-z0-9]+)$/i);
  if (match) return match[1].toUpperCase().slice(0, 4);
  if (isImageAttachment(file)) return 'IMG';
  return 'DOC';
}

export function validateLayoutFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; kind?: 'image' | 'document'; error?: string } {
  const isAllowedImageMime =
    file.type.startsWith('image/') &&
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type);
  const hasAllowedImageExt = /\.(jpe?g|png|webp|gif|svg)$/i.test(file.name);

  const isAllowedDocMime = (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type);
  const hasAllowedDocExt = /\.(pdf|docx?|xlsx?|txt|csv)$/i.test(file.name);

  const isImage = isAllowedImageMime || hasAllowedImageExt;
  const isDocument = !isImage && (isAllowedDocMime || hasAllowedDocExt);

  if (!isImage && !isDocument) {
    return {
      valid: false,
      error: 'Formato não suportado. Envie imagens (JPG, PNG, WebP, SVG) ou documentos (PDF, DOC, XLS).',
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'O arquivo selecionado está vazio.',
    };
  }
  if (isImage && file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'A imagem ultrapassa o limite de 10 MB. Selecione um arquivo menor.',
    };
  }
  if (isDocument && file.size > MAX_DOCUMENT_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'O documento ultrapassa o limite de 3 MB para armazenamento local. Compacte ou use um link externo.',
    };
  }
  return { valid: true, kind: isImage ? 'image' : 'document' };
}

export function validateImageFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const result = validateLayoutFileMeta(file);
  return { valid: result.valid, error: result.error };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Standard calendar days required per textile stage for lead time estimation.
 */
const STAGE_LEAD_DAYS: Record<EtapaProcesso, number> = {
  'Pedido recebido': 1,
  'Briefing conferido': 1,
  'Arte recebida': 1,
  'Layout em elaboração': 2,
  'Layout enviado para aprovação': 2,
  'Acompanhamento de alterações': 1,
  'Layout aprovado': 1,
  'Ficha visual liberada': 1,
  'Compra de material': 3,
  'Material recebido': 1,
  'Modelagem/ficha técnica': 2,
  Corte: 2,
  'Costura/montagem': 3,
  Personalização: 2,
  Acabamento: 1,
  'Controle de qualidade': 1,
  'Conferência visual final': 1,
  Embalagem: 1,
  Entrega: 1,
};

export function bumpLayoutVersion(currentVersion: string): string {
  const match = currentVersion.trim().match(/^v?(\d+)(?:\.(\d+))?$/i);
  if (!match) return 'v1.1';
  const major = Number(match[1]);
  const minor = match[2] !== undefined ? Number(match[2]) : 0;
  return `v${major}.${minor + 1}`;
}

export function getTodayISO(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysISO(targetISO: string, baseISO: string): number {
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const [by, bm, bd] = baseISO.split('-').map(Number);
  const targetUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const baseUtc = Date.UTC(by, (bm || 1) - 1, bd || 1);
  return Math.round((targetUtc - baseUtc) / (1000 * 60 * 60 * 24));
}

export function addDaysISO(baseISO: string, daysToAdd: number): string {
  const [by, bm, bd] = baseISO.split('-').map(Number);
  const d = new Date(Date.UTC(by, (bm || 1) - 1, bd || 1));
  d.setUTCDate(d.getUTCDate() + Math.round(daysToAdd));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function calculateEstimatedDeliveryDate(
  etapaAtual: EtapaProcesso,
  pecasPrevistas: number,
  baseDateISO: string = getTodayISO()
): { estimatedDateISO: string; totalDays: number } {
  const currentIdx = Math.max(0, getStageIndex(etapaAtual));
  let remainingStageDays = 0;
  for (let i = currentIdx; i < ETAPAS_PROCESSO.length; i++) {
    remainingStageDays += STAGE_LEAD_DAYS[ETAPAS_PROCESSO[i]];
  }
  const safePieces = Number.isFinite(pecasPrevistas) && pecasPrevistas > 0 ? pecasPrevistas : 0;
  // Volume adjustment: larger textile batches add extra cutting/sewing capacity days
  const sewingStageIdx = getStageIndex('Costura/montagem');
  const volumeExtraDays =
    currentIdx <= sewingStageIdx && safePieces > 150
      ? Math.ceil((safePieces - 150) / 150)
      : 0;

  const totalDays = Math.max(1, remainingStageDays + volumeExtraDays);
  return {
    estimatedDateISO: addDaysISO(baseDateISO, totalDays),
    totalDays,
  };
}

export function calculateOrderRisk(
  order: Pick<PedidoProducao, 'prazoEntrega' | 'status'>,
  todayISO: string = getTodayISO()
): RiscoPrazo {
  if (order.status === 'Concluído') {
    return 'No prazo';
  }
  const daysRemaining = diffDaysISO(order.prazoEntrega, todayISO);
  if (daysRemaining < 0 || order.status === 'Atrasado') {
    return 'Atrasado';
  }
  if (daysRemaining <= 2) {
    return 'Risco';
  }
  return 'No prazo';
}

export function getDeliveryDeadlineSummary(
  order: Pick<PedidoProducao, 'prazoEntrega' | 'status'>,
  todayISO: string = getTodayISO()
): DeliveryDeadlineSummary {
  const daysRemaining = diffDaysISO(order.prazoEntrega, todayISO);
  const risco = calculateOrderRisk(order, todayISO);

  if (order.status === 'Concluído') {
    return {
      risco: 'No prazo',
      daysRemaining,
      isOverdue: false,
      label: 'Entregue',
    };
  }

  if (risco === 'Atrasado') {
    const overdueDays = Math.abs(Math.min(0, daysRemaining));
    const label =
      overdueDays === 0
        ? 'Atrasado'
        : overdueDays === 1
          ? 'Atrasado há 1 dia'
          : `Atrasado há ${overdueDays} dias`;
    return {
      risco,
      daysRemaining,
      isOverdue: true,
      label,
    };
  }

  if (daysRemaining === 0) {
    return { risco, daysRemaining, isOverdue: false, label: 'Vence hoje' };
  }
  if (daysRemaining === 1) {
    return { risco, daysRemaining, isOverdue: false, label: 'Vence amanhã' };
  }
  if (daysRemaining <= 2) {
    return { risco, daysRemaining, isOverdue: false, label: `Vence em ${daysRemaining} dias` };
  }

  return {
    risco,
    daysRemaining,
    isOverdue: false,
    label: `Restam ${daysRemaining} dias`,
  };
}

export function formatElapsedDuration(hours: number): string {
  const totalHours = Math.max(0, Math.floor(hours));
  if (totalHours < 24) {
    return `${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getStageStagnationInfo(
  order: Pick<PedidoProducao, 'etapaAtual' | 'status' | 'historicoEtapas' | 'atualizadoEm'>,
  nowISO: string = new Date().toISOString()
): StageStagnationInfo {
  const matchingEntries = order.historicoEtapas.filter((h) => h.etapa === order.etapaAtual);
  const latestEntry =
    matchingEntries.length > 0
      ? matchingEntries[matchingEntries.length - 1]
      : order.historicoEtapas[order.historicoEtapas.length - 1];

  const enteredAt = latestEntry?.enteredAt ?? order.atualizadoEm;
  const enteredMs = Date.parse(enteredAt);
  const nowMs = Date.parse(nowISO);
  const rawHours =
    Number.isFinite(enteredMs) && Number.isFinite(nowMs)
      ? Math.max(0, (nowMs - enteredMs) / (1000 * 60 * 60))
      : 0;

  const isStalled = order.status !== 'Concluído' && rawHours > STAGNATION_THRESHOLD_HOURS;
  const hoursInStage = Math.floor(rawHours);
  const formatted = formatElapsedDuration(rawHours);

  const label =
    order.status === 'Concluído'
      ? 'Finalizado'
      : isStalled
        ? `Parado há ${formatted} (>48h)`
        : `Na etapa há ${formatted}`;

  return {
    enteredAt,
    hoursInStage,
    isStalled,
    label,
  };
}

export function getStageIndex(etapa: EtapaProcesso): number {
  return ETAPAS_PROCESSO.indexOf(etapa);
}

export function getStageProgressPercent(etapa: EtapaProcesso, status: PedidoProducao['status']): number {
  if (status === 'Concluído') return 100;
  const idx = getStageIndex(etapa);
  if (idx < 0) return 0;
  return Math.round(((idx + 1) / ETAPAS_PROCESSO.length) * 100);
}

export function isOrderLayoutBlocked(order: PedidoProducao): boolean {
  return order.layout.bloqueiaProducao && order.layout.statusLayout !== 'Aprovado';
}

export function canMoveOrderToStage(
  order: PedidoProducao,
  targetStage: EtapaProcesso
): { allowed: boolean; reason?: string } {
  const targetIndex = getStageIndex(targetStage);
  if (targetIndex < 0) {
    return { allowed: false, reason: 'Etapa de destino inválida.' };
  }
  if (targetIndex > LAYOUT_GATE_STAGE_INDEX && isOrderLayoutBlocked(order)) {
    return {
      allowed: false,
      reason:
        'Pedido bloqueado por layout: aprove o layout na aba Layouts & Visual antes de liberar a produção.',
    };
  }
  return { allowed: true };
}

export function canAdvanceOrderStage(order: PedidoProducao): {
  allowed: boolean;
  nextStage?: EtapaProcesso;
  reason?: string;
} {
  const currentIdx = getStageIndex(order.etapaAtual);
  if (currentIdx === ETAPAS_PROCESSO.length - 1) {
    if (order.status === 'Concluído') {
      return { allowed: false, reason: 'Pedido já finalizado na etapa de Entrega.' };
    }
    return { allowed: true, nextStage: 'Entrega' };
  }

  // From "Layout enviado para aprovação", advancing targets "Layout aprovado"
  // (using "Acompanhamento de alterações" specifically when alterations are needed)
  if (order.etapaAtual === 'Layout enviado para aprovação') {
    const targetStage: EtapaProcesso = 'Layout aprovado';
    const gate = canMoveOrderToStage(order, targetStage);
    if (!gate.allowed) {
      return { allowed: false, nextStage: targetStage, reason: gate.reason };
    }
    return { allowed: true, nextStage: targetStage };
  }

  const nextStage = ETAPAS_PROCESSO[currentIdx + 1];
  const gate = canMoveOrderToStage(order, nextStage);
  if (!gate.allowed) {
    return { allowed: false, nextStage, reason: gate.reason };
  }
  return { allowed: true, nextStage };
}

export function syncVisualStageForProcessStage(
  stage: EtapaProcesso,
  currentVisual: EtapaVisual
): EtapaVisual {
  const matchingVisual = ETAPAS_VISUAIS.find((item) => item.etapa === stage);
  if (matchingVisual) {
    return matchingVisual.etapa;
  }
  return currentVisual;
}

export function moveOrderToStage(
  order: PedidoProducao,
  targetStage: EtapaProcesso,
  nowISO: string = new Date().toISOString(),
  note?: string
): { updated: PedidoProducao; error?: string } {
  const gate = canMoveOrderToStage(order, targetStage);
  if (!gate.allowed) {
    return { updated: order, error: gate.reason };
  }

  const nextVisual = syncVisualStageForProcessStage(targetStage, order.layout.etapaVisual);
  let nextStatus = order.status;

  if (
    (targetStage === 'Layout enviado para aprovação' ||
      targetStage === 'Acompanhamento de alterações') &&
    order.layout.statusLayout !== 'Aprovado'
  ) {
    nextStatus = 'Aguardando aprovação';
  } else if (targetStage === 'Compra de material' && order.status === 'Não iniciado') {
    nextStatus = 'Aguardando material';
  } else if (
    targetStage !== 'Entrega' &&
    (order.status === 'Não iniciado' ||
      order.status === 'Aguardando aprovação' ||
      order.status === 'Aguardando material')
  ) {
    nextStatus = 'Em andamento';
  }

  const isFinishingDelivery = targetStage === 'Entrega' && order.etapaAtual === 'Entrega';
  if (isFinishingDelivery) {
    nextStatus = 'Concluído';
  }

  const nextPecasConcluidas =
    nextStatus === 'Concluído' ? order.pecasPrevistas : order.pecasConcluidas;

  const updated: PedidoProducao = {
    ...order,
    etapaAtual: targetStage,
    status: nextStatus,
    pecasConcluidas: nextPecasConcluidas,
    atualizadoEm: nowISO,
    layout: {
      ...order.layout,
      etapaVisual: nextVisual,
      atualizadoEm: nowISO,
    },
    historicoEtapas: [
      ...order.historicoEtapas,
      {
        etapa: targetStage,
        enteredAt: nowISO,
        responsavel: order.responsavel || 'Não atribuído',
        nota: note ?? (isFinishingDelivery ? 'Pedido concluído e entregue' : undefined),
      },
    ],
  };

  return { updated };
}

export function advanceOrderStage(
  order: PedidoProducao,
  nowISO: string = new Date().toISOString()
): { updated: PedidoProducao; error?: string } {
  const check = canAdvanceOrderStage(order);
  if (!check.allowed || !check.nextStage) {
    return { updated: order, error: check.reason };
  }
  return moveOrderToStage(order, check.nextStage, nowISO);
}

export function validateOrderInput(input: OrderFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.codigo.trim()) {
    errors.codigo = 'Informe o código do pedido.';
  }
  if (!input.cliente.trim()) {
    errors.cliente = 'Informe o nome do cliente.';
  }
  if (!input.produto.trim()) {
    errors.produto = 'Informe o produto ou referência têxtil.';
  }
  if (!Number.isFinite(input.pecasPrevistas) || input.pecasPrevistas <= 0) {
    errors.pecasPrevistas = 'Peças previstas deve ser maior que zero.';
  }
  if (
    !Number.isFinite(input.pecasConcluidas) ||
    input.pecasConcluidas < 0 ||
    input.pecasConcluidas > input.pecasPrevistas
  ) {
    errors.pecasConcluidas = 'Peças concluídas deve estar entre 0 e peças previstas.';
  }
  if (!input.prazoEntrega || !/^\d{4}-\d{2}-\d{2}$/.test(input.prazoEntrega)) {
    errors.prazoEntrega = 'Informe uma data válida de prazo de entrega.';
  }
  return errors;
}

export function applyOrderEdit(
  existing: PedidoProducao,
  input: OrderFormInput,
  nowISO: string = new Date().toISOString()
): PedidoProducao {
  const nextPrevistas = Math.max(1, Math.round(Number(input.pecasPrevistas) || existing.pecasPrevistas));
  const rawConcluidas = Math.max(0, Math.round(Number(input.pecasConcluidas) || 0));
  const nextConcluidas =
    input.status === 'Concluído' ? nextPrevistas : Math.min(nextPrevistas, rawConcluidas);

  const stageChanged = input.etapaAtual !== existing.etapaAtual;
  const approvedNow =
    input.statusLayout === 'Aprovado' && existing.layout.statusLayout !== 'Aprovado';

  const syncedVisual = stageChanged
    ? syncVisualStageForProcessStage(input.etapaAtual, existing.layout.etapaVisual)
    : approvedNow
      ? 'Layout aprovado'
      : existing.layout.etapaVisual;

  const nextHistorico = stageChanged
    ? [
        ...existing.historicoEtapas,
        {
          etapa: input.etapaAtual,
          enteredAt: nowISO,
          responsavel: input.responsavel.trim() || existing.responsavel || 'Não atribuído',
          nota: 'Etapa atualizada na edição do pedido.',
        },
      ]
    : existing.historicoEtapas;

  return {
    ...existing,
    codigo: input.codigo.trim(),
    cliente: input.cliente.trim(),
    produto: input.produto.trim(),
    tecidoCor: input.tecidoCor.trim() || 'Padrão do pedido',
    responsavel: input.responsavel.trim(),
    status: input.status,
    etapaAtual: input.etapaAtual,
    pecasPrevistas: nextPrevistas,
    pecasConcluidas: nextConcluidas,
    prazoEntrega: input.prazoEntrega,
    observacoes: input.observacoes.trim(),
    atualizadoEm: nowISO,
    historicoEtapas: nextHistorico,
    layout: {
      ...existing.layout,
      etapaVisual: syncedVisual,
      statusLayout: input.statusLayout,
      linkArteOriginal: input.linkArteOriginal.trim(),
      linkMockup: input.linkMockup.trim(),
      arteAnexo: input.arteAnexo !== undefined ? input.arteAnexo : existing.layout.arteAnexo ?? null,
      mockupAnexo:
        input.mockupAnexo !== undefined ? input.mockupAnexo : existing.layout.mockupAnexo ?? null,
      bloqueiaProducao: input.bloqueiaProducao,
      divergenciaVisual: input.divergenciaVisual,
      aprovadoEm: approvedNow ? nowISO : existing.layout.aprovadoEm,
      atualizadoEm: nowISO,
    },
  };
}

export function computeDashboardMetrics(
  orders: PedidoProducao[],
  reworks: RetrabalhoRegistro[],
  todayISO: string = getTodayISO(),
  nowISO: string = new Date().toISOString(),
  alteracoes: AlteracaoProducao[] = []
): DashboardMetrics {
  const openOrders = orders.filter((o) => o.status !== 'Concluído');
  const pedidosAbertos = openOrders.length;

  let pedidosAtrasados = 0;
  let pedidosEmRisco = 0;
  let pedidosParados48h = 0;
  let aguardandoMaterial = 0;
  let semResponsavel = 0;
  let emRetrabalhoPedidos = 0;

  for (const order of openOrders) {
    const risk = calculateOrderRisk(order, todayISO);
    const stagnation = getStageStagnationInfo(order, nowISO);
    if (risk === 'Atrasado') pedidosAtrasados += 1;
    if (risk === 'Risco') pedidosEmRisco += 1;
    if (stagnation.isStalled) pedidosParados48h += 1;
    if (order.status === 'Aguardando material') aguardandoMaterial += 1;
    if (!order.responsavel.trim()) semResponsavel += 1;
    if (order.status === 'Em retrabalho') emRetrabalhoPedidos += 1;
  }

  const retrabalhosAbertos = reworks.filter((r) => r.status === 'Aberto').length;

  const qcOrders = orders.filter(
    (o) => typeof o.taxaAprovacaoQc === 'number' && !Number.isNaN(o.taxaAprovacaoQc)
  );
  const aprovacaoMedia =
    qcOrders.length > 0
      ? Math.round(
          qcOrders.reduce((acc, o) => acc + (o.taxaAprovacaoQc ?? 0), 0) / qcOrders.length
        )
      : 100;

  const pecasPrevistas = orders.reduce((acc, o) => acc + o.pecasPrevistas, 0);
  const pecasConcluidas = orders.reduce((acc, o) => acc + o.pecasConcluidas, 0);
  const percentualPecasConcluidas =
    pecasPrevistas > 0 ? Math.round((pecasConcluidas / pecasPrevistas) * 100) : 0;

  const totalBase = orders.length;

  const resumoStatus = STATUS_GERAL_LIST.map((status) => {
    const qtd = orders.filter((o) => o.status === status).length;
    const percent = totalBase > 0 ? Math.round((qtd / totalBase) * 100) : 0;
    return { label: status, qtd, percent };
  });

  const resumoEtapas = ETAPAS_PROCESSO.map((etapa) => {
    const qtd = orders.filter((o) => o.etapaAtual === etapa).length;
    const percent = totalBase > 0 ? Math.round((qtd / totalBase) * 100) : 0;
    return { label: etapa, qtd, percent };
  });

  const atencaoPedidos = [
    {
      id: 'atrasados',
      verificar: 'Atrasados',
      criterio: 'Risco = Atrasado',
      qtd: pedidosAtrasados,
      acaoSugerida: 'Replanejar prazo e priorizar operação',
      targetTab: 'pedidos' as const,
      filterPreset: 'risco:Atrasado',
    },
    {
      id: 'risco-2-dias',
      verificar: 'Risco próximos 2 dias',
      criterio: 'Risco = Risco',
      qtd: pedidosEmRisco,
      acaoSugerida: 'Checar etapa atual e remover gargalos',
      targetTab: 'pedidos' as const,
      filterPreset: 'risco:Risco',
    },
    {
      id: 'parados-48h',
      verificar: 'Parados > 48h na etapa',
      criterio: 'Mesma etapa há mais de 48h',
      qtd: pedidosParados48h,
      acaoSugerida: 'Destravar etapa atual e cobrar responsável',
      targetTab: 'pedidos' as const,
      filterPreset: 'parado48h',
    },
    {
      id: 'sem-responsavel',
      verificar: 'Sem responsável',
      criterio: 'Responsável vazio',
      qtd: semResponsavel,
      acaoSugerida: 'Definir dono do pedido',
      targetTab: 'pedidos' as const,
      filterPreset: 'semResponsavel',
    },
    {
      id: 'material-pendente',
      verificar: 'Material pendente',
      criterio: 'Status = Aguardando material',
      qtd: aguardandoMaterial,
      acaoSugerida: 'Cobrar fornecedor ou buscar alternativa',
      targetTab: 'pedidos' as const,
      filterPreset: 'status:Aguardando material',
    },
    {
      id: 'em-retrabalho',
      verificar: 'Em retrabalho',
      criterio: 'Status = Em retrabalho',
      qtd: emRetrabalhoPedidos,
      acaoSugerida: 'Acompanhar correção e causa raiz',
      targetTab: 'retrabalhos' as const,
      filterPreset: 'status:Aberto',
    },
  ];

  // Visual control metrics
  const layoutsPendentes = orders.filter(
    (o) => o.layout.statusLayout === 'Pendente' || o.layout.statusLayout === 'Ajuste solicitado'
  ).length;
  const layoutsAprovados = orders.filter((o) => o.layout.statusLayout === 'Aprovado').length;
  const bloqueadosPorLayout = orders.filter((o) => isOrderLayoutBlocked(o)).length;
  const divergenciasVisuais = orders.filter((o) => o.layout.divergenciaVisual).length;

  const semArteAnexada = orders.filter((o) => !hasOriginalArt(o.layout)).length;
  const semMockup = orders.filter((o) => !hasMockupLayout(o.layout)).length;
  const emAcompanhamentoAlteracoes = orders.filter(
    (o) =>
      o.etapaAtual === 'Acompanhamento de alterações' ||
      o.layout.etapaVisual === 'Acompanhamento de alterações'
  ).length;
  const alteracoesRegistradas = alteracoes.length;

  const atencaoVisual = [
    {
      id: 'sem-arte',
      verificar: 'Sem arte anexada',
      criterio: 'Sem arquivo ou link de arte',
      qtd: semArteAnexada,
      acaoSugerida: 'Solicitar arquivo correto antes do layout',
      targetTab: 'layouts' as const,
      filterPreset: 'semArte',
    },
    {
      id: 'sem-mockup',
      verificar: 'Sem mockup/layout',
      criterio: 'Sem arquivo ou link de mockup',
      qtd: semMockup,
      acaoSugerida: 'Criar ou anexar prova visual',
      targetTab: 'layouts' as const,
      filterPreset: 'semMockup',
    },
    {
      id: 'em-alteracoes',
      verificar: 'Em acompanhamento de alterações',
      criterio: 'Ajustes de arte/layout em andamento',
      qtd: emAcompanhamentoAlteracoes,
      acaoSugerida: 'Conferir registro de alterações e reenviar prova',
      targetTab: 'alteracoes' as const,
      filterPreset: 'todos',
    },
    {
      id: 'aguardando-aprovacao-visual',
      verificar: 'Aguardando aprovação',
      criterio: 'Status layout pendente',
      qtd: layoutsPendentes,
      acaoSugerida: 'Enviar lembrete para cliente',
      targetTab: 'layouts' as const,
      filterPreset: 'pendente',
    },
    {
      id: 'bloqueado-layout',
      verificar: 'Bloqueado por layout',
      criterio: 'Bloqueia produção = Sim',
      qtd: bloqueadosPorLayout,
      acaoSugerida: 'Não liberar produção sem aprovação',
      targetTab: 'layouts' as const,
      filterPreset: 'bloqueado',
    },
    {
      id: 'divergencia-visual',
      verificar: 'Divergência visual',
      criterio: 'Divergência = Sim',
      qtd: divergenciasVisuais,
      acaoSugerida: 'Corrigir antes de embalar/entregar',
      targetTab: 'layouts' as const,
      filterPreset: 'divergencia',
    },
  ];

  const resumoEtapasVisuais = ETAPAS_VISUAIS.map(({ etapa, observacao }) => {
    const qtd = orders.filter((o) => o.layout.etapaVisual === etapa).length;
    const percent = totalBase > 0 ? Math.round((qtd / totalBase) * 100) : 0;
    return {
      etapa,
      qtd,
      percent,
      observacao,
    };
  });

  return {
    pedidosAbertos,
    pedidosAtrasados,
    pedidosEmRisco,
    pedidosParados48h,
    aguardandoMaterial,
    retrabalhosAbertos,
    aprovacaoMedia,
    pecasPrevistas,
    pecasConcluidas,
    percentualPecasConcluidas,
    resumoStatus,
    resumoEtapas,
    atencaoPedidos,
    layoutsPendentes,
    layoutsAprovados,
    bloqueadosPorLayout,
    divergenciasVisuais,
    alteracoesRegistradas,
    emAcompanhamentoAlteracoes,
    atencaoVisual,
    resumoEtapasVisuais,
  };
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function exportOrdersToCsv(
  orders: PedidoProducao[],
  todayISO: string = getTodayISO(),
  alteracoes: AlteracaoProducao[] = []
): string {
  const headers = [
    'Código',
    'Cliente',
    'Produto',
    'Tecido/Cor',
    'Responsável',
    'Status Geral',
    'Etapa Atual',
    'Risco',
    'Peças Previstas',
    'Peças Concluídas',
    'Aprovação QC (%)',
    'Prazo Entrega',
    'Etapa Visual',
    'Status Layout',
    'Versão Layout',
    'Alterações Registradas',
    'Bloqueia Produção',
    'Divergência Visual',
    'Link Arte Original',
    'Link Mockup',
  ];

  const escapeCsv = (val: string | number | boolean | null | undefined): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = orders.map((o) => {
    const changesCount = alteracoes.filter((a) => a.pedidoId === o.id).length;
    return [
      o.codigo,
      o.cliente,
      o.produto,
      o.tecidoCor,
      o.responsavel,
      o.status,
      o.etapaAtual,
      calculateOrderRisk(o, todayISO),
      o.pecasPrevistas,
      o.pecasConcluidas,
      o.taxaAprovacaoQc ?? '',
      formatDateBR(o.prazoEntrega),
      o.layout.etapaVisual,
      o.layout.statusLayout,
      o.layout.versao,
      changesCount,
      o.layout.bloqueiaProducao ? 'Sim' : 'Não',
      o.layout.divergenciaVisual ? 'Sim' : 'Não',
      o.layout.linkArteOriginal ||
        (o.layout.arteAnexo
          ? `[${getAttachmentExtensionLabel(o.layout.arteAnexo)}] ${o.layout.arteAnexo.name}`
          : ''),
      o.layout.linkMockup ||
        (o.layout.mockupAnexo
          ? `[${getAttachmentExtensionLabel(o.layout.mockupAnexo)}] ${o.layout.mockupAnexo.name}`
          : ''),
    ];
  });

  return [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
}
