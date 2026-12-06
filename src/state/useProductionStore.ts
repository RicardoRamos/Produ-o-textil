import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  advanceOrderStage,
  applyOrderEdit,
  bumpLayoutVersion,
  computeDashboardMetrics,
  getTodayISO,
  moveOrderToStage,
} from '../domain/productionRules';
import { createInitialSeedData } from '../domain/seedData';
import type {
  AlteracaoProducao,
  EtapaProcesso,
  EtapaVisual,
  LayoutAnexo,
  OrderFormInput,
  PedidoProducao,
  RetrabalhoRegistro,
  StatusGeral,
  StatusLayout,
  TipoAlteracao,
} from '../domain/types';

const STORAGE_KEY = 'trama_producao_textil_v1';
const CHANNEL_NAME = 'trama_producao_sync_v1';

interface StoredState {
  orders: PedidoProducao[];
  reworks: RetrabalhoRegistro[];
  alteracoes: AlteracaoProducao[];
  lastUpdatedAt: string;
}

export interface FeedbackNotice {
  type: 'success' | 'warning' | 'error';
  message: string;
}

function loadInitialState(): StoredState {
  if (typeof window === 'undefined') {
    const seed = createInitialSeedData();
    return { ...seed, lastUpdatedAt: new Date().toISOString() };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      if (Array.isArray(parsed.orders) && Array.isArray(parsed.reworks)) {
        return {
          orders: parsed.orders,
          reworks: parsed.reworks,
          alteracoes: Array.isArray(parsed.alteracoes) ? parsed.alteracoes : [],
          lastUpdatedAt: parsed.lastUpdatedAt ?? new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall back to deterministic seed
  }
  const seed = createInitialSeedData();
  return { ...seed, lastUpdatedAt: new Date().toISOString() };
}

export function useProductionStore() {
  const [state, setState] = useState<StoredState>(() => loadInitialState());
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);
  const [todayISO, setTodayISO] = useState<string>(() => getTodayISO());
  const [nowISO, setNowISO] = useState<string>(() => new Date().toISOString());

  // Persist to localStorage & notify other tabs in real time
  const commitState = useCallback((updater: (prev: StoredState) => StoredState) => {
    let quotaExceeded = false;
    setState((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        quotaExceeded = true;
      }
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const channel = new BroadcastChannel(CHANNEL_NAME);
          channel.postMessage(next);
          channel.close();
        } catch {
          // Ignore BroadcastChannel errors
        }
      }
      return next;
    });
    if (quotaExceeded) {
      setNotice({
        type: 'warning',
        message:
          'Limite de armazenamento local do navegador atingido. Remova imagens antigas para continuar salvando anexos.',
      });
    }
  }, []);

  // Listen to real-time updates from other tabs & keep todayISO fresh
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (event: MessageEvent<StoredState>) => {
          if (event.data && Array.isArray(event.data.orders)) {
            setState({
              ...event.data,
              alteracoes: Array.isArray(event.data.alteracoes) ? event.data.alteracoes : [],
            });
          }
        };
      } catch {
        channel = null;
      }
    }

    const interval = window.setInterval(() => {
      const now = new Date();
      const freshToday = getTodayISO(now);
      setTodayISO((prev) => (prev === freshToday ? prev : freshToday));
      setNowISO(now.toISOString());
    }, 60_000);

    return () => {
      channel?.close();
      window.clearInterval(interval);
    };
  }, []);

  const showNotice = useCallback((type: FeedbackNotice['type'], message: string) => {
    setNotice({ type, message });
  }, []);

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(state.orders, state.reworks, todayISO, nowISO, state.alteracoes),
    [state.orders, state.reworks, state.alteracoes, todayISO, nowISO]
  );

  const createOrder = useCallback(
    (input: OrderFormInput) => {
      const nowISO = new Date().toISOString();
      const id = `ord-${Date.now().toString(36)}`;
      const etapaVisual: EtapaVisual =
        input.etapaAtual === 'Arte recebida' ||
        input.etapaAtual === 'Layout em elaboração' ||
        input.etapaAtual === 'Layout enviado para aprovação' ||
        input.etapaAtual === 'Layout aprovado' ||
        input.etapaAtual === 'Ficha visual liberada' ||
        input.etapaAtual === 'Conferência visual final'
          ? input.etapaAtual
          : input.statusLayout === 'Aprovado'
            ? 'Ficha visual liberada'
            : 'Arte recebida';

      const newOrder: PedidoProducao = {
        id,
        codigo: input.codigo.trim(),
        cliente: input.cliente.trim(),
        produto: input.produto.trim(),
        tecidoCor: input.tecidoCor.trim() || 'Padrão do pedido',
        responsavel: input.responsavel.trim(),
        status: input.status,
        etapaAtual: input.etapaAtual,
        pecasPrevistas: Number(input.pecasPrevistas),
        pecasConcluidas: Number(input.pecasConcluidas),
        taxaAprovacaoQc: null,
        dataEntrada: todayISO,
        prazoEntrega: input.prazoEntrega,
        observacoes: input.observacoes.trim(),
        layout: {
          id: `lay-${Date.now().toString(36)}`,
          pedidoId: id,
          etapaVisual,
          statusLayout: input.statusLayout,
          linkArteOriginal: input.linkArteOriginal.trim(),
          linkMockup: input.linkMockup.trim(),
          arteAnexo: input.arteAnexo ?? null,
          mockupAnexo: input.mockupAnexo ?? null,
          bloqueiaProducao: input.bloqueiaProducao,
          divergenciaVisual: input.divergenciaVisual,
          versao: 'v1.0',
          aprovadoEm: input.statusLayout === 'Aprovado' ? nowISO : undefined,
          atualizadoEm: nowISO,
        },
        historicoEtapas: [
          {
            etapa: input.etapaAtual,
            enteredAt: nowISO,
            responsavel: input.responsavel.trim() || 'Não atribuído',
            nota: 'Pedido cadastrado no sistema.',
          },
        ],
        atualizadoEm: nowISO,
      };

      commitState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        lastUpdatedAt: nowISO,
      }));
      showNotice('success', `Pedido ${newOrder.codigo} cadastrado com sucesso.`);
      return newOrder;
    },
    [commitState, showNotice, todayISO]
  );

  const updateOrder = useCallback(
    (orderId: string, patch: Partial<PedidoProducao>) => {
      const nowISO = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((order) =>
          order.id === orderId ? { ...order, ...patch, atualizadoEm: nowISO } : order
        ),
        lastUpdatedAt: nowISO,
      }));
    },
    [commitState]
  );

  const editOrder = useCallback(
    (orderId: string, input: OrderFormInput) => {
      const nowISO = new Date().toISOString();
      const trimmedCode = input.codigo.trim();
      const trimmedClient = input.cliente.trim();

      commitState((prev) => {
        let autoChange: AlteracaoProducao | null = null;

        const nextOrders = prev.orders.map((order) => {
          if (order.id !== orderId) return order;
          const edited = applyOrderEdit(order, input, nowISO);

          const arteLinkChanged =
            edited.layout.linkArteOriginal !== order.layout.linkArteOriginal;
          const arteFileChanged =
            (edited.layout.arteAnexo?.uploadedAt ?? null) !==
            (order.layout.arteAnexo?.uploadedAt ?? null);
          const mockupLinkChanged = edited.layout.linkMockup !== order.layout.linkMockup;
          const mockupFileChanged =
            (edited.layout.mockupAnexo?.uploadedAt ?? null) !==
            (order.layout.mockupAnexo?.uploadedAt ?? null);
          const ajusteSolicitadoNow =
            edited.layout.statusLayout === 'Ajuste solicitado' &&
            order.layout.statusLayout !== 'Ajuste solicitado';

          const arteChanged = arteLinkChanged || arteFileChanged;
          const layoutChanged = mockupLinkChanged || mockupFileChanged || ajusteSolicitadoNow;

          if (arteChanged || layoutChanged) {
            const nextVersion = bumpLayoutVersion(order.layout.versao);
            const parts: string[] = [];
            if (arteFileChanged) {
              parts.push(
                edited.layout.arteAnexo
                  ? `Arte anexada (${edited.layout.arteAnexo.name})`
                  : 'Anexo da arte original removido'
              );
            }
            if (arteLinkChanged) parts.push('Link da arte original atualizado');
            if (mockupFileChanged) {
              parts.push(
                edited.layout.mockupAnexo
                  ? `Mockup anexado (${edited.layout.mockupAnexo.name})`
                  : 'Anexo do mockup removido'
              );
            }
            if (mockupLinkChanged) parts.push('Link do mockup atualizado');
            if (ajusteSolicitadoNow) parts.push('Status do layout alterado para Ajuste solicitado');

            const tipo: TipoAlteracao =
              arteChanged && layoutChanged
                ? 'Arte e Layout'
                : arteChanged
                  ? 'Arte'
                  : 'Layout';

            autoChange = {
              id: `alt-${Date.now().toString(36)}`,
              pedidoId: order.id,
              codigoPedido: edited.codigo,
              cliente: edited.cliente,
              tipo,
              origem: 'Automático',
              versaoAnterior: order.layout.versao,
              versaoNova: nextVersion,
              descricao: `${parts.join('; ')} na edição do pedido.`,
              responsavel: edited.responsavel || 'Equipe de Produção',
              etapaNoMomento: edited.etapaAtual,
              movidoParaAcompanhamento: edited.etapaAtual === 'Acompanhamento de alterações',
              criadoEm: nowISO,
            };

            return {
              ...edited,
              layout: {
                ...edited.layout,
                versao: nextVersion,
              },
              historicoEtapas: [
                ...edited.historicoEtapas,
                {
                  etapa: edited.etapaAtual,
                  enteredAt: nowISO,
                  responsavel: edited.responsavel || 'Equipe de Produção',
                  nota: `Alteração de ${tipo} (${order.layout.versao} → ${nextVersion}): ${parts.join('; ')}.`,
                },
              ],
            };
          }

          return edited;
        });

        const syncedAlteracoes = prev.alteracoes.map((alt) =>
          alt.pedidoId === orderId
            ? { ...alt, codigoPedido: trimmedCode, cliente: trimmedClient }
            : alt
        );

        return {
          ...prev,
          orders: nextOrders,
          reworks: prev.reworks.map((rework) =>
            rework.pedidoId === orderId
              ? { ...rework, codigoPedido: trimmedCode, cliente: trimmedClient }
              : rework
          ),
          alteracoes: autoChange ? [autoChange, ...syncedAlteracoes] : syncedAlteracoes,
          lastUpdatedAt: nowISO,
        };
      });
      showNotice('success', `Pedido ${trimmedCode} atualizado com sucesso.`);
    },
    [commitState, showNotice]
  );

  const deleteOrder = useCallback(
    (orderId: string) => {
      const nowISO = new Date().toISOString();
      const target = state.orders.find((o) => o.id === orderId);
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.filter((o) => o.id !== orderId),
        reworks: prev.reworks.filter((r) => r.pedidoId !== orderId),
        alteracoes: prev.alteracoes.filter((a) => a.pedidoId !== orderId),
        lastUpdatedAt: nowISO,
      }));
      if (target) {
        showNotice('success', `Pedido ${target.codigo} removido.`);
      }
    },
    [commitState, showNotice, state.orders]
  );

  const handleAdvanceStage = useCallback(
    (orderId: string): { ok: boolean; error?: string } => {
      const target = state.orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: 'Pedido não encontrado.' };

      const nowISO = new Date().toISOString();
      const result = advanceOrderStage(target, nowISO);
      if (result.error) {
        showNotice('warning', `${target.codigo}: ${result.error}`);
        return { ok: false, error: result.error };
      }

      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? result.updated : o)),
        lastUpdatedAt: nowISO,
      }));
      showNotice(
        'success',
        `${target.codigo} avançou para "${result.updated.etapaAtual}"${
          result.updated.status === 'Concluído' ? ' (Concluído)' : ''
        }.`
      );
      return { ok: true };
    },
    [commitState, showNotice, state.orders]
  );

  const handleMoveToStage = useCallback(
    (orderId: string, targetStage: EtapaProcesso): { ok: boolean; error?: string } => {
      const target = state.orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: 'Pedido não encontrado.' };
      if (target.etapaAtual === targetStage) return { ok: true };

      const nowISO = new Date().toISOString();
      const result = moveOrderToStage(target, targetStage, nowISO);
      if (result.error) {
        showNotice('warning', `${target.codigo}: ${result.error}`);
        return { ok: false, error: result.error };
      }

      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? result.updated : o)),
        lastUpdatedAt: nowISO,
      }));
      showNotice('success', `${target.codigo} movido para "${targetStage}".`);
      return { ok: true };
    },
    [commitState, showNotice, state.orders]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: StatusGeral) => {
      const nowISO = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                pecasConcluidas: status === 'Concluído' ? o.pecasPrevistas : o.pecasConcluidas,
                atualizadoEm: nowISO,
              }
            : o
        ),
        lastUpdatedAt: nowISO,
      }));
    },
    [commitState]
  );

  const updateLayout = useCallback(
    (
      orderId: string,
      patch: Partial<{
        etapaVisual: EtapaVisual;
        statusLayout: StatusLayout;
        linkArteOriginal: string;
        linkMockup: string;
        arteAnexo: LayoutAnexo | null;
        mockupAnexo: LayoutAnexo | null;
        bloqueiaProducao: boolean;
        divergenciaVisual: boolean;
        notaDivergencia: string;
        versao: string;
      }>,
      successMessage?: string
    ) => {
      const nowISO = new Date().toISOString();
      commitState((prev) => {
        let autoChange: AlteracaoProducao | null = null;

        const nextOrders = prev.orders.map((order) => {
          if (order.id !== orderId) return order;
          const nextStatusLayout = patch.statusLayout ?? order.layout.statusLayout;
          const approvedNow =
            patch.statusLayout === 'Aprovado' && order.layout.statusLayout !== 'Aprovado';
          const ajusteSolicitadoNow =
            patch.statusLayout === 'Ajuste solicitado' &&
            order.layout.statusLayout !== 'Ajuste solicitado';

          const arteFileChanged =
            patch.arteAnexo !== undefined &&
            (patch.arteAnexo?.uploadedAt ?? null) !== (order.layout.arteAnexo?.uploadedAt ?? null);
          const mockupFileChanged =
            patch.mockupAnexo !== undefined &&
            (patch.mockupAnexo?.uploadedAt ?? null) !==
              (order.layout.mockupAnexo?.uploadedAt ?? null);
          const arteLinkChanged =
            patch.linkArteOriginal !== undefined &&
            patch.linkArteOriginal !== order.layout.linkArteOriginal;
          const mockupLinkChanged =
            patch.linkMockup !== undefined && patch.linkMockup !== order.layout.linkMockup;
          const divergenceFlagged =
            patch.divergenciaVisual === true && !order.layout.divergenciaVisual;
          const notaChanged =
            patch.notaDivergencia !== undefined &&
            patch.notaDivergencia.trim() !== (order.layout.notaDivergencia ?? '').trim() &&
            patch.notaDivergencia.trim().length > 0;

          const arteChanged = arteFileChanged || arteLinkChanged;
          const layoutChanged =
            mockupFileChanged ||
            mockupLinkChanged ||
            ajusteSolicitadoNow ||
            divergenceFlagged ||
            notaChanged;
          const hasVisualAlteration = arteChanged || layoutChanged;

          const nextVersion =
            patch.versao ??
            (hasVisualAlteration ? bumpLayoutVersion(order.layout.versao) : order.layout.versao);

          const nextBloqueio =
            patch.bloqueiaProducao !== undefined
              ? patch.bloqueiaProducao
              : approvedNow
                ? false
                : ajusteSolicitadoNow
                  ? true
                  : order.layout.bloqueiaProducao;

          const nextEtapaVisual: EtapaVisual =
            patch.etapaVisual ??
            (approvedNow
              ? 'Layout aprovado'
              : ajusteSolicitadoNow
                ? 'Acompanhamento de alterações'
                : order.layout.etapaVisual);

          let nextOrderStatus = order.status;
          if (approvedNow && order.status === 'Aguardando aprovação') {
            nextOrderStatus = 'Em andamento';
          } else if (ajusteSolicitadoNow && order.status !== 'Concluído') {
            nextOrderStatus = 'Aguardando aprovação';
          }

          const nextEtapaAtual: EtapaProcesso =
            ajusteSolicitadoNow && order.status !== 'Concluído'
              ? 'Acompanhamento de alterações'
              : order.etapaAtual;

          let nextHistorico = order.historicoEtapas;

          if (hasVisualAlteration) {
            const parts: string[] = [];
            if (arteFileChanged) {
              parts.push(
                patch.arteAnexo
                  ? `Nova arte original anexada (${patch.arteAnexo.name})`
                  : 'Arquivo da arte original removido'
              );
            }
            if (arteLinkChanged) parts.push('Link da arte original atualizado');
            if (mockupFileChanged) {
              parts.push(
                patch.mockupAnexo
                  ? `Novo mockup/layout anexado (${patch.mockupAnexo.name})`
                  : 'Arquivo do mockup removido'
              );
            }
            if (mockupLinkChanged) parts.push('Link do mockup atualizado');
            if (ajusteSolicitadoNow) parts.push('Ajuste de layout solicitado');
            if (divergenceFlagged) parts.push('Divergência visual sinalizada');
            if (notaChanged && patch.notaDivergencia) {
              parts.push(`Nota: ${patch.notaDivergencia.trim()}`);
            }

            const tipo: TipoAlteracao =
              arteChanged && layoutChanged
                ? 'Arte e Layout'
                : arteChanged
                  ? 'Arte'
                  : 'Layout';

            const descricao = `${parts.join('; ')}.`;

            autoChange = {
              id: `alt-${Date.now().toString(36)}`,
              pedidoId: order.id,
              codigoPedido: order.codigo,
              cliente: order.cliente,
              tipo,
              origem: 'Automático',
              versaoAnterior: order.layout.versao,
              versaoNova: nextVersion,
              descricao,
              responsavel: order.responsavel || 'Equipe de Arte/Layout',
              etapaNoMomento: nextEtapaAtual,
              movidoParaAcompanhamento: nextEtapaAtual === 'Acompanhamento de alterações',
              criadoEm: nowISO,
            };

            nextHistorico = [
              ...order.historicoEtapas,
              {
                etapa: nextEtapaAtual,
                enteredAt: nowISO,
                responsavel: order.responsavel || 'Equipe de Arte/Layout',
                nota: `Registro de alteração (${tipo} · ${order.layout.versao} → ${nextVersion}): ${descricao}`,
              },
            ];
          }

          return {
            ...order,
            status: nextOrderStatus,
            etapaAtual: nextEtapaAtual,
            historicoEtapas: nextHistorico,
            atualizadoEm: nowISO,
            layout: {
              ...order.layout,
              ...patch,
              versao: nextVersion,
              statusLayout: nextStatusLayout,
              bloqueiaProducao: nextBloqueio,
              etapaVisual: nextEtapaVisual,
              aprovadoEm: approvedNow ? nowISO : order.layout.aprovadoEm,
              atualizadoEm: nowISO,
            },
          };
        });

        return {
          ...prev,
          orders: nextOrders,
          alteracoes: autoChange ? [autoChange, ...prev.alteracoes] : prev.alteracoes,
          lastUpdatedAt: nowISO,
        };
      });
      if (successMessage) {
        showNotice('success', successMessage);
      }
    },
    [commitState, showNotice]
  );

  const registerLayoutChange = useCallback(
    (payload: {
      pedidoId: string;
      tipo: TipoAlteracao;
      descricao: string;
      responsavel: string;
      moverParaAcompanhamento: boolean;
    }) => {
      const target = state.orders.find((o) => o.id === payload.pedidoId);
      if (!target) return;

      const nowISO = new Date().toISOString();
      const nextVersion = bumpLayoutVersion(target.layout.versao);
      const responsavelFinal = payload.responsavel.trim() || target.responsavel || 'Equipe de Arte';
      const descricaoFinal = payload.descricao.trim();
      const nextStage: EtapaProcesso = payload.moverParaAcompanhamento
        ? 'Acompanhamento de alterações'
        : target.etapaAtual;

      const record: AlteracaoProducao = {
        id: `alt-${Date.now().toString(36)}`,
        pedidoId: target.id,
        codigoPedido: target.codigo,
        cliente: target.cliente,
        tipo: payload.tipo,
        origem: 'Manual',
        versaoAnterior: target.layout.versao,
        versaoNova: nextVersion,
        descricao: descricaoFinal,
        responsavel: responsavelFinal,
        etapaNoMomento: nextStage,
        movidoParaAcompanhamento: payload.moverParaAcompanhamento,
        criadoEm: nowISO,
      };

      commitState((prev) => ({
        ...prev,
        alteracoes: [record, ...prev.alteracoes],
        orders: prev.orders.map((order) => {
          if (order.id !== target.id) return order;
          return {
            ...order,
            etapaAtual: nextStage,
            status:
              payload.moverParaAcompanhamento && order.status !== 'Concluído'
                ? 'Aguardando aprovação'
                : order.status,
            atualizadoEm: nowISO,
            layout: {
              ...order.layout,
              versao: nextVersion,
              etapaVisual: payload.moverParaAcompanhamento
                ? 'Acompanhamento de alterações'
                : order.layout.etapaVisual,
              statusLayout: payload.moverParaAcompanhamento
                ? 'Ajuste solicitado'
                : order.layout.statusLayout,
              bloqueiaProducao: payload.moverParaAcompanhamento
                ? true
                : order.layout.bloqueiaProducao,
              atualizadoEm: nowISO,
            },
            historicoEtapas: [
              ...order.historicoEtapas,
              {
                etapa: nextStage,
                enteredAt: nowISO,
                responsavel: responsavelFinal,
                nota: `Alteração de ${payload.tipo} (${target.layout.versao} → ${nextVersion}): ${descricaoFinal}`,
              },
            ],
          };
        }),
        lastUpdatedAt: nowISO,
      }));

      showNotice(
        'success',
        `Alteração de ${payload.tipo} registrada em ${target.codigo} (${target.layout.versao} → ${nextVersion}).`
      );
    },
    [commitState, showNotice, state.orders]
  );

  const createRework = useCallback(
    (payload: {
      pedidoId: string;
      etapaOrigem: EtapaProcesso;
      causaRaiz: string;
      pecasAfetadas: number;
      responsavelCorrecao: string;
    }) => {
      const order = state.orders.find((o) => o.id === payload.pedidoId);
      if (!order) return;

      const nowISO = new Date().toISOString();
      const record: RetrabalhoRegistro = {
        id: `ret-${Date.now().toString(36)}`,
        pedidoId: order.id,
        codigoPedido: order.codigo,
        cliente: order.cliente,
        etapaOrigem: payload.etapaOrigem,
        causaRaiz: payload.causaRaiz.trim(),
        pecasAfetadas: payload.pecasAfetadas,
        responsavelCorrecao: payload.responsavelCorrecao.trim() || order.responsavel || 'Qualidade',
        status: 'Aberto',
        criadoEm: nowISO,
      };

      const nextApproval =
        order.pecasPrevistas > 0
          ? Math.max(
              0,
              Math.min(
                100,
                Math.round(((order.pecasPrevistas - payload.pecasAfetadas) / order.pecasPrevistas) * 100)
              )
            )
          : order.taxaAprovacaoQc;

      commitState((prev) => ({
        ...prev,
        reworks: [record, ...prev.reworks],
        orders: prev.orders.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: 'Em retrabalho',
                taxaAprovacaoQc: nextApproval,
                atualizadoEm: nowISO,
              }
            : o
        ),
        lastUpdatedAt: nowISO,
      }));
      showNotice('warning', `Retrabalho registrado para ${order.codigo}.`);
    },
    [commitState, showNotice, state.orders]
  );

  const resolveRework = useCallback(
    (reworkId: string) => {
      const target = state.reworks.find((r) => r.id === reworkId);
      if (!target) return;

      const nowISO = new Date().toISOString();
      commitState((prev) => {
        const nextReworks = prev.reworks.map((r) =>
          r.id === reworkId ? { ...r, status: 'Resolvido' as const, resolvidoEm: nowISO } : r
        );
        const stillHasOpenRework = nextReworks.some(
          (r) => r.pedidoId === target.pedidoId && r.status === 'Aberto'
        );

        const nextOrders = prev.orders.map((o) => {
          if (o.id !== target.pedidoId) return o;
          return {
            ...o,
            status: !stillHasOpenRework && o.status === 'Em retrabalho' ? 'Em andamento' : o.status,
            layout: {
              ...o.layout,
              divergenciaVisual: !stillHasOpenRework ? false : o.layout.divergenciaVisual,
            },
            atualizadoEm: nowISO,
          };
        });

        return {
          ...prev,
          orders: nextOrders,
          reworks: nextReworks,
          lastUpdatedAt: nowISO,
        };
      });
      showNotice(
        'success',
        `Retrabalho de ${target.codigoPedido} concluído e pedido liberado para seguir o fluxo.`
      );
    },
    [commitState, showNotice, state.reworks]
  );

  const resetToSeed = useCallback(() => {
    const seed = createInitialSeedData();
    const nowISO = new Date().toISOString();
    commitState(() => ({
      orders: seed.orders,
      reworks: seed.reworks,
      alteracoes: seed.alteracoes,
      lastUpdatedAt: nowISO,
    }));
    showNotice('success', 'Base de produção restaurada para os dados iniciais da planilha.');
  }, [commitState, showNotice]);

  return {
    orders: state.orders,
    reworks: state.reworks,
    alteracoes: state.alteracoes,
    lastUpdatedAt: state.lastUpdatedAt,
    todayISO,
    nowISO,
    metrics,
    notice,
    dismissNotice,
    createOrder,
    editOrder,
    updateOrder,
    deleteOrder,
    advanceStage: handleAdvanceStage,
    moveToStage: handleMoveToStage,
    updateOrderStatus,
    updateLayout,
    registerLayoutChange,
    createRework,
    resolveRework,
    resetToSeed,
  };
}
