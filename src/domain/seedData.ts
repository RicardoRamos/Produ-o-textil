import { getTodayISO } from './productionRules';
import type { AlteracaoProducao, PedidoProducao, RetrabalhoRegistro } from './types';

function shiftDays(baseDate: Date, deltaDays: number): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + deltaDays);
  return getTodayISO(d);
}

/**
 * Deterministic seed dataset calibrated to match the exact baseline numbers
 * of the user's spreadsheet ("Acompanhamento_producao_textil_revisada_ANDF"):
 * - 4 Pedidos abertos, 4 Atrasados, 0 Em risco, 1 Aguardando material
 * - 1 Retrabalho aberto, 93% Aprovação média, 1000 Peças previstas, 488 Peças concluídas
 * - Status: 1 Em andamento (25%), 1 Aguardando aprovação (25%), 1 Aguardando material (25%), 1 Em retrabalho (25%)
 * - Etapas: 1 Layout enviado para aprovação, 1 Compra de material, 1 Corte, 1 Controle de qualidade
 * - Visual: 1 Layout pendente, 3 Layouts aprovados, 1 Bloqueado por layout, 1 Divergência visual
 */
export function createInitialSeedData(referenceDate: Date = new Date()): {
  orders: PedidoProducao[];
  reworks: RetrabalhoRegistro[];
  alteracoes: AlteracaoProducao[];
} {
  const nowISO = referenceDate.toISOString();

  const orders: PedidoProducao[] = [
    {
      id: 'ord-014',
      codigo: 'PED-2026-014',
      cliente: 'Atlântica Uniformes Corporativos',
      produto: 'Camisa Polo Piquet Bordada (Logo Peito)',
      tecidoCor: 'Piquet 50/50 · Azul Marinho',
      responsavel: 'Camila Ferreira',
      status: 'Aguardando aprovação',
      etapaAtual: 'Layout enviado para aprovação',
      pecasPrevistas: 150,
      pecasConcluidas: 0,
      taxaAprovacaoQc: null,
      dataEntrada: shiftDays(referenceDate, -12),
      prazoEntrega: shiftDays(referenceDate, -2),
      observacoes:
        'Aguardando validação final do cliente sobre proporção do bordado na manga direita.',
      layout: {
        id: 'lay-014',
        pedidoId: 'ord-014',
        etapaVisual: 'Layout enviado para aprovação',
        statusLayout: 'Pendente',
        linkArteOriginal: 'https://arquivos.trama.local/artes/ped-014-logo-vetorial.ai',
        linkMockup: 'https://arquivos.trama.local/mockups/ped-014-polo-v2.pdf',
        bloqueiaProducao: true,
        divergenciaVisual: false,
        versao: 'v2.1',
        atualizadoEm: nowISO,
      },
      historicoEtapas: [
        {
          etapa: 'Pedido recebido',
          enteredAt: `${shiftDays(referenceDate, -12)}T09:15:00.000Z`,
          responsavel: 'Camila Ferreira',
        },
        {
          etapa: 'Briefing conferido',
          enteredAt: `${shiftDays(referenceDate, -11)}T11:30:00.000Z`,
          responsavel: 'Camila Ferreira',
        },
        {
          etapa: 'Arte recebida',
          enteredAt: `${shiftDays(referenceDate, -10)}T14:00:00.000Z`,
          responsavel: 'Diego Almeida',
        },
        {
          etapa: 'Layout em elaboração',
          enteredAt: `${shiftDays(referenceDate, -9)}T10:20:00.000Z`,
          responsavel: 'Diego Almeida',
        },
        {
          etapa: 'Layout enviado para aprovação',
          enteredAt: `${shiftDays(referenceDate, -7)}T16:45:00.000Z`,
          responsavel: 'Camila Ferreira',
          nota: 'Enviado mockup v2.1 ao cliente via e-mail.',
        },
      ],
      atualizadoEm: nowISO,
    },
    {
      id: 'ord-015',
      codigo: 'PED-2026-015',
      cliente: 'Rede Horizonte Supermercados',
      produto: 'Avental Brim Pesado com Bolso Frontal',
      tecidoCor: 'Brim 260g · Verde Musgo',
      responsavel: 'Rafael Nogueira',
      status: 'Aguardando material',
      etapaAtual: 'Compra de material',
      pecasPrevistas: 200,
      pecasConcluidas: 0,
      taxaAprovacaoQc: null,
      dataEntrada: shiftDays(referenceDate, -16),
      prazoEntrega: shiftDays(referenceDate, -1),
      observacoes:
        'Fornecedor de brim verde musgo reprogramou entrega do lote de 180m; aguardando confirmação.',
      layout: {
        id: 'lay-015',
        pedidoId: 'ord-015',
        etapaVisual: 'Layout aprovado',
        statusLayout: 'Aprovado',
        linkArteOriginal: 'https://arquivos.trama.local/artes/ped-015-horizonte.svg',
        linkMockup: 'https://arquivos.trama.local/mockups/ped-015-avental-aprovado.pdf',
        bloqueiaProducao: false,
        divergenciaVisual: false,
        versao: 'v1.0',
        aprovadoEm: `${shiftDays(referenceDate, -11)}T15:10:00.000Z`,
        atualizadoEm: nowISO,
      },
      historicoEtapas: [
        {
          etapa: 'Pedido recebido',
          enteredAt: `${shiftDays(referenceDate, -16)}T08:30:00.000Z`,
          responsavel: 'Rafael Nogueira',
        },
        {
          etapa: 'Layout aprovado',
          enteredAt: `${shiftDays(referenceDate, -11)}T15:10:00.000Z`,
          responsavel: 'Rafael Nogueira',
        },
        {
          etapa: 'Ficha visual liberada',
          enteredAt: `${shiftDays(referenceDate, -10)}T09:00:00.000Z`,
          responsavel: 'Diego Almeida',
        },
        {
          etapa: 'Compra de material',
          enteredAt: `${shiftDays(referenceDate, -9)}T13:20:00.000Z`,
          responsavel: 'Rafael Nogueira',
          nota: 'Aguardando faturamento do rolo de brim.',
        },
      ],
      atualizadoEm: nowISO,
    },
    {
      id: 'ord-016',
      codigo: 'PED-2026-016',
      cliente: 'Clube Esportivo Serra Azul',
      produto: 'Camiseta Dry-Fit Sublimada Oficial',
      tecidoCor: 'Dry-Fit UV50 · Branco / Royal',
      responsavel: 'Mariana Costa',
      status: 'Em andamento',
      etapaAtual: 'Corte',
      pecasPrevistas: 350,
      pecasConcluidas: 220,
      taxaAprovacaoQc: 96,
      dataEntrada: shiftDays(referenceDate, -18),
      prazoEntrega: shiftDays(referenceDate, -3),
      observacoes: 'Grade P, M e G já cortadas e enfestadas; finalizando grade GG nesta tarde.',
      layout: {
        id: 'lay-016',
        pedidoId: 'ord-016',
        etapaVisual: 'Ficha visual liberada',
        statusLayout: 'Aprovado',
        linkArteOriginal: 'https://arquivos.trama.local/artes/ped-016-escudo-serra.cdr',
        linkMockup: 'https://arquivos.trama.local/mockups/ped-016-dryfit-final.pdf',
        bloqueiaProducao: false,
        divergenciaVisual: false,
        versao: 'v3.0',
        aprovadoEm: `${shiftDays(referenceDate, -13)}T17:00:00.000Z`,
        atualizadoEm: nowISO,
      },
      historicoEtapas: [
        {
          etapa: 'Pedido recebido',
          enteredAt: `${shiftDays(referenceDate, -18)}T10:00:00.000Z`,
          responsavel: 'Mariana Costa',
        },
        {
          etapa: 'Ficha visual liberada',
          enteredAt: `${shiftDays(referenceDate, -12)}T11:15:00.000Z`,
          responsavel: 'Diego Almeida',
        },
        {
          etapa: 'Material recebido',
          enteredAt: `${shiftDays(referenceDate, -8)}T14:40:00.000Z`,
          responsavel: 'Rafael Nogueira',
        },
        {
          etapa: 'Modelagem/ficha técnica',
          enteredAt: `${shiftDays(referenceDate, -6)}T09:10:00.000Z`,
          responsavel: 'Mariana Costa',
        },
        {
          etapa: 'Corte',
          enteredAt: new Date(referenceDate.getTime() - 18 * 60 * 60 * 1000).toISOString(),
          responsavel: 'Mariana Costa',
          nota: '220 de 350 peças cortadas com 96% de aproveitamento.',
        },
      ],
      atualizadoEm: nowISO,
    },
    {
      id: 'ord-017',
      codigo: 'PED-2026-017',
      cliente: 'Construtora Vértice Engenharia',
      produto: 'Jaleco Operacional com Faixa Refletiva',
      tecidoCor: 'Sarja 100% Algodão · Cinza Chumbo',
      responsavel: 'Lucas Mendes',
      status: 'Em retrabalho',
      etapaAtual: 'Controle de qualidade',
      pecasPrevistas: 300,
      pecasConcluidas: 268,
      taxaAprovacaoQc: 90,
      dataEntrada: shiftDays(referenceDate, -22),
      prazoEntrega: shiftDays(referenceDate, -4),
      observacoes:
        '32 peças apresentaram deslocamento de 1,5cm na estampa traseira durante inspeção de qualidade.',
      layout: {
        id: 'lay-017',
        pedidoId: 'ord-017',
        etapaVisual: 'Conferência visual final',
        statusLayout: 'Aprovado',
        linkArteOriginal: 'https://arquivos.trama.local/artes/ped-017-vertice.ai',
        linkMockup: 'https://arquivos.trama.local/mockups/ped-017-jaleco-aprovado.pdf',
        bloqueiaProducao: false,
        divergenciaVisual: true,
        notaDivergencia:
          'Estampa nas costas ficou 1,5cm acima do gabarito da ficha visual em 32 unidades.',
        versao: 'v1.2',
        aprovadoEm: `${shiftDays(referenceDate, -17)}T10:30:00.000Z`,
        atualizadoEm: nowISO,
      },
      historicoEtapas: [
        {
          etapa: 'Pedido recebido',
          enteredAt: `${shiftDays(referenceDate, -22)}T09:00:00.000Z`,
          responsavel: 'Lucas Mendes',
        },
        {
          etapa: 'Corte',
          enteredAt: `${shiftDays(referenceDate, -14)}T08:15:00.000Z`,
          responsavel: 'Mariana Costa',
        },
        {
          etapa: 'Costura/montagem',
          enteredAt: `${shiftDays(referenceDate, -10)}T08:30:00.000Z`,
          responsavel: 'Lucas Mendes',
        },
        {
          etapa: 'Personalização',
          enteredAt: `${shiftDays(referenceDate, -7)}T13:00:00.000Z`,
          responsavel: 'Lucas Mendes',
        },
        {
          etapa: 'Acabamento',
          enteredAt: `${shiftDays(referenceDate, -5)}T15:20:00.000Z`,
          responsavel: 'Lucas Mendes',
        },
        {
          etapa: 'Controle de qualidade',
          enteredAt: `${shiftDays(referenceDate, -3)}T11:45:00.000Z`,
          responsavel: 'Lucas Mendes',
          nota: '268 peças aprovadas; 32 encaminhadas para retrabalho visual.',
        },
      ],
      atualizadoEm: nowISO,
    },
  ];

  const reworks: RetrabalhoRegistro[] = [
    {
      id: 'ret-001',
      pedidoId: 'ord-017',
      codigoPedido: 'PED-2026-017',
      cliente: 'Construtora Vértice Engenharia',
      etapaOrigem: 'Personalização',
      causaRaiz:
        'Desalinhamento do gabarito de silk nas costas (desvio de 1,5cm em relação à ficha visual liberada).',
      pecasAfetadas: 32,
      responsavelCorrecao: 'Lucas Mendes',
      status: 'Aberto',
      criadoEm: `${shiftDays(referenceDate, -3)}T12:10:00.000Z`,
    },
  ];

  const alteracoes: AlteracaoProducao[] = [
    {
      id: 'alt-001',
      pedidoId: 'ord-014',
      codigoPedido: 'PED-2026-014',
      cliente: 'Atlântica Uniformes Corporativos',
      tipo: 'Layout',
      origem: 'Manual',
      versaoAnterior: 'v2.0',
      versaoNova: 'v2.1',
      descricao:
        'Ajustada proporção do bordado do logo na manga direita conforme revisão comercial do cliente.',
      responsavel: 'Diego Almeida',
      etapaNoMomento: 'Acompanhamento de alterações',
      movidoParaAcompanhamento: true,
      criadoEm: `${shiftDays(referenceDate, -8)}T15:20:00.000Z`,
    },
    {
      id: 'alt-002',
      pedidoId: 'ord-016',
      codigoPedido: 'PED-2026-016',
      cliente: 'Clube Esportivo Serra Azul',
      tipo: 'Arte e Layout',
      origem: 'Manual',
      versaoAnterior: 'v2.0',
      versaoNova: 'v3.0',
      descricao:
        'Atualizado vetor do escudo oficial e realinhada numeração sublimada nas costas antes da liberação da ficha visual.',
      responsavel: 'Diego Almeida',
      etapaNoMomento: 'Acompanhamento de alterações',
      movidoParaAcompanhamento: true,
      criadoEm: `${shiftDays(referenceDate, -14)}T11:40:00.000Z`,
    },
  ];

  return { orders, reworks, alteracoes };
}
