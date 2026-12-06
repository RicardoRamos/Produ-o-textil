import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceOrderStage,
  applyOrderEdit,
  bumpLayoutVersion,
  calculateEstimatedDeliveryDate,
  calculateOrderRisk,
  canMoveOrderToStage,
  computeDashboardMetrics,
  exportOrdersToCsv,
  getDeliveryDeadlineSummary,
  getStageStagnationInfo,
  hasMockupLayout,
  hasOriginalArt,
  isImageAttachment,
  isPdfAttachment,
  validateLayoutFileMeta,
  validateOrderInput,
} from './productionRules';
import { createInitialSeedData } from './seedData';
import type { OrderFormInput } from './types';

test('seed data matches all baseline KPIs from the textile spreadsheet', () => {
  const refDate = new Date('2026-11-27T12:00:00.000Z');
  const { orders, reworks, alteracoes } = createInitialSeedData(refDate);
  const metrics = computeDashboardMetrics(
    orders,
    reworks,
    '2026-11-27',
    refDate.toISOString(),
    alteracoes
  );

  assert.equal(metrics.pedidosAbertos, 4);
  assert.equal(metrics.pedidosAtrasados, 4);
  assert.equal(metrics.pedidosEmRisco, 0);
  assert.equal(metrics.pedidosParados48h, 3);
  assert.equal(metrics.aguardandoMaterial, 1);
  assert.equal(metrics.retrabalhosAbertos, 1);
  assert.equal(metrics.aprovacaoMedia, 93);
  assert.equal(metrics.pecasPrevistas, 1000);
  assert.equal(metrics.pecasConcluidas, 488);

  // Visual control KPIs
  assert.equal(metrics.layoutsPendentes, 1);
  assert.equal(metrics.layoutsAprovados, 3);
  assert.equal(metrics.bloqueadosPorLayout, 1);
  assert.equal(metrics.divergenciasVisuais, 1);
  assert.equal(metrics.alteracoesRegistradas, 2);

  // All 19 stages (including Acompanhamento de alterações) & 7 visual stages present
  assert.equal(metrics.resumoEtapas.length, 19);
  assert.ok(metrics.resumoEtapas.some((s) => s.label === 'Acompanhamento de alterações'));
  assert.equal(metrics.resumoStatus.length, 8);
  assert.equal(metrics.resumoEtapasVisuais.length, 7);
  assert.ok(metrics.atencaoPedidos.some((a) => a.id === 'parados-48h' && a.qtd === 3));
});

test('calculateOrderRisk and getDeliveryDeadlineSummary classify overdue, risk, and remaining days', () => {
  assert.equal(
    calculateOrderRisk({ prazoEntrega: '2026-11-26', status: 'Em andamento' }, '2026-11-27'),
    'Atrasado'
  );
  const overdue2 = getDeliveryDeadlineSummary(
    { prazoEntrega: '2026-11-25', status: 'Em andamento' },
    '2026-11-27'
  );
  assert.equal(overdue2.isOverdue, true);
  assert.equal(overdue2.daysRemaining, -2);
  assert.equal(overdue2.label, 'Atrasado há 2 dias');

  const dueToday = getDeliveryDeadlineSummary(
    { prazoEntrega: '2026-11-27', status: 'Em andamento' },
    '2026-11-27'
  );
  assert.equal(dueToday.risco, 'Risco');
  assert.equal(dueToday.label, 'Vence hoje');

  const onTime = getDeliveryDeadlineSummary(
    { prazoEntrega: '2026-12-02', status: 'Em andamento' },
    '2026-11-27'
  );
  assert.equal(onTime.risco, 'No prazo');
  assert.equal(onTime.label, 'Restam 5 dias');

  const done = getDeliveryDeadlineSummary(
    { prazoEntrega: '2026-11-20', status: 'Concluído' },
    '2026-11-27'
  );
  assert.equal(done.isOverdue, false);
  assert.equal(done.label, 'Entregue');
});

test('calculateEstimatedDeliveryDate scales with remaining stages and batch volume', () => {
  const earlySmall = calculateEstimatedDeliveryDate('Pedido recebido', 100, '2026-11-27');
  const earlyLarge = calculateEstimatedDeliveryDate('Pedido recebido', 600, '2026-11-27');
  const lateSmall = calculateEstimatedDeliveryDate('Embalagem', 100, '2026-11-27');

  assert.ok(earlyLarge.totalDays > earlySmall.totalDays);
  assert.ok(earlySmall.totalDays > lateSmall.totalDays);
  assert.equal(lateSmall.totalDays, 2);
  assert.equal(lateSmall.estimatedDateISO, '2026-11-29');
});

test('getStageStagnationInfo flags orders stalled strictly over 48 hours and resets on stage advance', () => {
  const baseOrder = createInitialSeedData(new Date('2026-11-27T12:00:00.000Z')).orders[1];

  // Exactly 48 hours -> not yet > 48h
  const at48h = getStageStagnationInfo(
    {
      ...baseOrder,
      historicoEtapas: [
        { etapa: baseOrder.etapaAtual, enteredAt: '2026-11-25T12:00:00.000Z', responsavel: 'Rafael' },
      ],
    },
    '2026-11-27T12:00:00.000Z'
  );
  assert.equal(at48h.isStalled, false);
  assert.equal(at48h.hoursInStage, 48);

  // 49 hours -> stalled > 48h
  const at49h = getStageStagnationInfo(
    {
      ...baseOrder,
      historicoEtapas: [
        { etapa: baseOrder.etapaAtual, enteredAt: '2026-11-25T11:00:00.000Z', responsavel: 'Rafael' },
      ],
    },
    '2026-11-27T12:00:00.000Z'
  );
  assert.equal(at49h.isStalled, true);
  assert.equal(at49h.hoursInStage, 49);
  assert.ok(at49h.label.includes('>48h'));

  // Advancing clears stagnation immediately
  const advanced = advanceOrderStage(baseOrder, '2026-11-27T12:00:00.000Z');
  const afterAdvance = getStageStagnationInfo(advanced.updated, '2026-11-27T12:00:00.000Z');
  assert.equal(afterAdvance.isStalled, false);
  assert.equal(afterAdvance.hoursInStage, 0);
});

test('layout block prevents advancing past Layout enviado para aprovação until approved', () => {
  const refDate = new Date('2026-11-27T12:00:00.000Z');
  const { orders } = createInitialSeedData(refDate);
  const blockedOrder = orders[0]; // PED-2026-014

  const blockedCheck = canMoveOrderToStage(blockedOrder, 'Layout aprovado');
  assert.equal(blockedCheck.allowed, false);
  assert.ok(blockedCheck.reason?.includes('bloqueado por layout'));

  const blockedAdvance = advanceOrderStage(blockedOrder, '2026-11-27T13:00:00.000Z');
  assert.ok(blockedAdvance.error);
  assert.equal(blockedAdvance.updated.etapaAtual, 'Layout enviado para aprovação');

  // Approve layout and advance
  const approvedOrder = {
    ...blockedOrder,
    layout: {
      ...blockedOrder.layout,
      statusLayout: 'Aprovado' as const,
      bloqueiaProducao: false,
    },
  };
  const next = advanceOrderStage(approvedOrder, '2026-11-27T13:05:00.000Z');
  assert.equal(next.error, undefined);
  assert.equal(next.updated.etapaAtual, 'Layout aprovado');
  assert.equal(next.updated.status, 'Em andamento');
  assert.equal(next.updated.layout.etapaVisual, 'Layout aprovado');
  assert.equal(next.updated.historicoEtapas.length, blockedOrder.historicoEtapas.length + 1);
});

test('validateOrderInput catches empty required fields and invalid piece quantities', () => {
  const invalid: OrderFormInput = {
    codigo: '',
    cliente: '  ',
    produto: '',
    tecidoCor: '',
    responsavel: '',
    status: 'Não iniciado',
    etapaAtual: 'Pedido recebido',
    pecasPrevistas: 0,
    pecasConcluidas: 10,
    prazoEntrega: '',
    observacoes: '',
    linkArteOriginal: '',
    linkMockup: '',
    statusLayout: 'Pendente',
    bloqueiaProducao: true,
    divergenciaVisual: false,
  };

  const errors = validateOrderInput(invalid);
  assert.ok(errors.codigo);
  assert.ok(errors.cliente);
  assert.ok(errors.produto);
  assert.ok(errors.pecasPrevistas);
  assert.ok(errors.pecasConcluidas);
  assert.ok(errors.prazoEntrega);

  const valid: OrderFormInput = {
    ...invalid,
    codigo: 'PED-2026-018',
    cliente: 'Malharia Sul',
    produto: 'Moletom Canguru',
    pecasPrevistas: 120,
    pecasConcluidas: 0,
    prazoEntrega: '2026-12-10',
  };
  assert.deepEqual(validateOrderInput(valid), {});
});

test('exportOrdersToCsv produces valid header and order rows', () => {
  const refDate = new Date('2026-11-27T12:00:00.000Z');
  const { orders } = createInitialSeedData(refDate);
  const csv = exportOrdersToCsv(orders, '2026-11-27');
  const lines = csv.split('\n');
  assert.equal(lines.length, 5); // 1 header + 4 orders
  assert.ok(lines[0].includes('Etapa Atual'));
  assert.ok(lines[1].includes('PED-2026-014'));
});

test('image attachments satisfy art/mockup presence checks even without URLs', () => {
  const refDate = new Date('2026-11-27T12:00:00.000Z');
  const { orders, reworks } = createInitialSeedData(refDate);

  const withoutUrlOrImage = {
    ...orders[0],
    layout: {
      ...orders[0].layout,
      linkArteOriginal: '',
      linkMockup: '',
      arteAnexo: null,
      mockupAnexo: null,
    },
  };
  assert.equal(hasOriginalArt(withoutUrlOrImage.layout), false);
  assert.equal(hasMockupLayout(withoutUrlOrImage.layout), false);

  const metricsMissing = computeDashboardMetrics(
    [withoutUrlOrImage, ...orders.slice(1)],
    reworks,
    '2026-11-27',
    refDate.toISOString()
  );
  assert.equal(metricsMissing.atencaoVisual.find((i) => i.id === 'sem-arte')?.qtd, 1);
  assert.equal(metricsMissing.atencaoVisual.find((i) => i.id === 'sem-mockup')?.qtd, 1);

  const withAttachedImages = {
    ...withoutUrlOrImage,
    layout: {
      ...withoutUrlOrImage.layout,
      arteAnexo: {
        name: 'logo.png',
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        mimeType: 'image/png',
        sizeBytes: 1200,
        uploadedAt: refDate.toISOString(),
      },
      mockupAnexo: {
        name: 'camisa-frente.jpg',
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        mimeType: 'image/jpeg',
        sizeBytes: 2400,
        uploadedAt: refDate.toISOString(),
      },
    },
  };
  assert.equal(hasOriginalArt(withAttachedImages.layout), true);
  assert.equal(hasMockupLayout(withAttachedImages.layout), true);

  const metricsAttached = computeDashboardMetrics(
    [withAttachedImages, ...orders.slice(1)],
    reworks,
    '2026-11-27',
    refDate.toISOString()
  );
  assert.equal(metricsAttached.atencaoVisual.find((i) => i.id === 'sem-arte')?.qtd, 0);
  assert.equal(metricsAttached.atencaoVisual.find((i) => i.id === 'sem-mockup')?.qtd, 0);
});

test('validateLayoutFileMeta supports images and documents (PDF, DOC, XLS) with size limits', () => {
  const png = validateLayoutFileMeta({ name: 'layout.png', type: 'image/png', size: 250_000 });
  assert.equal(png.valid, true);
  assert.equal(png.kind, 'image');

  const jpg = validateLayoutFileMeta({
    name: 'foto-celular.jpg',
    type: 'image/jpeg',
    size: 1_500_000,
  });
  assert.equal(jpg.valid, true);
  assert.equal(jpg.kind, 'image');

  const pdf = validateLayoutFileMeta({
    name: 'ficha-tecnica.pdf',
    type: 'application/pdf',
    size: 500_000,
  });
  assert.equal(pdf.valid, true);
  assert.equal(pdf.kind, 'document');
  assert.equal(isPdfAttachment({ name: 'ficha-tecnica.pdf', mimeType: 'application/pdf' }), true);
  assert.equal(isImageAttachment({ name: 'ficha-tecnica.pdf', mimeType: 'application/pdf' }), false);

  const docx = validateLayoutFileMeta({
    name: 'briefing.docx',
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: 180_000,
  });
  assert.equal(docx.valid, true);
  assert.equal(docx.kind, 'document');

  // Oversized PDF (> 3 MB) rejected
  assert.equal(
    validateLayoutFileMeta({
      name: 'catalogo-pesado.pdf',
      type: 'application/pdf',
      size: 4 * 1024 * 1024,
    }).valid,
    false
  );

  // Oversized image (> 10 MB) rejected
  assert.equal(
    validateLayoutFileMeta({ name: 'gigante.png', type: 'image/png', size: 15 * 1024 * 1024 }).valid,
    false
  );

  // Unsupported format rejected
  assert.equal(
    validateLayoutFileMeta({
      name: 'instalador.exe',
      type: 'application/x-msdownload',
      size: 50_000,
    }).valid,
    false
  );
});

test('applyOrderEdit updates all order fields, appends history on stage change, and clamps pieces', () => {
  const refDate = new Date('2026-11-27T12:00:00.000Z');
  const { orders } = createInitialSeedData(refDate);
  const original = orders[0];

  const edited = applyOrderEdit(
    original,
    {
      codigo: 'PED-2026-014-REV',
      cliente: 'Atlântica Uniformes LTDA',
      produto: 'Camisa Polo Piquet Manga Longa',
      tecidoCor: 'Piquet 50/50 · Azul Marinho',
      responsavel: 'Mariana Costa',
      status: 'Em andamento',
      etapaAtual: 'Corte',
      pecasPrevistas: 120,
      pecasConcluidas: 150, // exceeds previstas -> should clamp to 120
      prazoEntrega: '2026-12-15',
      observacoes: 'Grade revisada pelo cliente.',
      linkArteOriginal: 'https://arquivos.trama.local/arte-nova.pdf',
      linkMockup: original.layout.linkMockup,
      arteAnexo: null,
      mockupAnexo: null,
      statusLayout: 'Aprovado',
      bloqueiaProducao: false,
      divergenciaVisual: false,
    },
    '2026-11-28T10:00:00.000Z'
  );

  assert.equal(edited.codigo, 'PED-2026-014-REV');
  assert.equal(edited.cliente, 'Atlântica Uniformes LTDA');
  assert.equal(edited.produto, 'Camisa Polo Piquet Manga Longa');
  assert.equal(edited.pecasPrevistas, 120);
  assert.equal(edited.pecasConcluidas, 120);
  assert.equal(edited.etapaAtual, 'Corte');
  assert.equal(edited.historicoEtapas.length, original.historicoEtapas.length + 1);
  assert.equal(edited.historicoEtapas[edited.historicoEtapas.length - 1].etapa, 'Corte');
  assert.equal(edited.layout.statusLayout, 'Aprovado');
  assert.equal(edited.layout.bloqueiaProducao, false);
  assert.equal(edited.layout.aprovadoEm, '2026-11-28T10:00:00.000Z');
});

test('Acompanhamento de alterações allows tracking revisions before approval and bumpLayoutVersion increments cleanly', () => {
  const refDate = new Date('2026-11-27T12:00:00.000Z');
  const { orders } = createInitialSeedData(refDate);
  const blockedOrder = orders[0];

  // Blocked order CAN enter Acompanhamento de alterações to track layout/art revisions
  assert.equal(canMoveOrderToStage(blockedOrder, 'Acompanhamento de alterações').allowed, true);
  // Blocked order CANNOT pass into Layout aprovado until approved
  assert.equal(canMoveOrderToStage(blockedOrder, 'Layout aprovado').allowed, false);

  assert.equal(bumpLayoutVersion('v1.0'), 'v1.1');
  assert.equal(bumpLayoutVersion('v2.1'), 'v2.2');
  assert.equal(bumpLayoutVersion('v3'), 'v3.1');
});
