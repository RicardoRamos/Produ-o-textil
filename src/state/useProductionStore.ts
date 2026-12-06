import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  advanceOrderStage,
  applyOrderEdit,
  computeDashboardMetrics,
  getTodayISO,
  moveOrderToStage,
} from '../domain/productionRules';
import { createInitialSeedData } from '../domain/seedData';
import type {
  EtapaProcesso,
  EtapaVisual,
  LayoutAnexo,
  OrderFormInput,
  PedidoProducao,
  RetrabalhoRegistro,
  StatusGeral,
  StatusLayout,
} from '../domain/types';

const STORAGE_KEY = 'trama_producao_textil_v1';
const CHANNEL_NAME = 'trama_producao_sync_v1';

interface StoredState {
  orders: PedidoProducao[];
  reworks: RetrabalhoRegistro[];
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
            setState(event.data);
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
    () => computeDashboardMetrics(state.orders, state.reworks, todayISO, nowISO),
    [state.orders, state.reworks, todayISO, nowISO]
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

      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((order) =>
          order.id === orderId ? applyOrderEdit(order, input, nowISO) : order
        ),
        reworks: prev.reworks.map((rework) =>
          rework.pedidoId === orderId
            ? { ...rework, codigoPedido: trimmedCode, cliente: trimmedClient }
            : rework
        ),
        lastUpdatedAt: nowISO,
      }));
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
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((order) => {
          if (order.id !== orderId) return order;
          const nextStatusLayout = patch.statusLayout ?? order.layout.statusLayout;
          const approvedNow =
            patch.statusLayout === 'Aprovado' && order.layout.statusLayout !== 'Aprovado';
          const nextBloqueio =
            patch.bloqueiaProducao !== undefined
              ? patch.bloqueiaProducao
              : approvedNow
                ? false
                : order.layout.bloqueiaProducao;
          const nextEtapaVisual =
            patch.etapaVisual ??
            (approvedNow ? 'Layout aprovado' : order.layout.etapaVisual);

          let nextOrderStatus = order.status;
          if (approvedNow && order.status === 'Aguardando aprovação') {
            nextOrderStatus = 'Em andamento';
          }

          return {
            ...order,
            status: nextOrderStatus,
            atualizadoEm: nowISO,
            layout: {
              ...order.layout,
              ...patch,
              statusLayout: nextStatusLayout,
              bloqueiaProducao: nextBloqueio,
              etapaVisual: nextEtapaVisual,
              aprovadoEm: approvedNow ? nowISO : order.layout.aprovadoEm,
              atualizadoEm: nowISO,
            },
          };
        }),
        lastUpdatedAt: nowISO,
      }));
      if (successMessage) {
        showNotice('success', successMessage);
      }
    },
    [commitState, showNotice]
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
      lastUpdatedAt: nowISO,
    }));
    showNotice('success', 'Base de produção restaurada para os dados iniciais da planilha.');
  }, [commitState, showNotice]);

  return {
    orders: state.orders,
    reworks: state.reworks,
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
    createRework,
    resolveRework,
    resetToSeed,
  };
}
