import { ArrowRight, Lock, Pencil } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatDateBR,
  getDeliveryDeadlineSummary,
  getStageIndex,
  getStageStagnationInfo,
  isOrderLayoutBlocked,
} from '../domain/productionRules';
import {
  ETAPAS_PROCESSO,
  MACRO_FASES,
  type EtapaProcesso,
  type PedidoProducao,
} from '../domain/types';
import { PrazoAlert, StagnationAlert, StatusGeralLabel } from './StatusText';

interface PipelineViewProps {
  orders: PedidoProducao[];
  todayISO: string;
  nowISO: string;
  highlightedStage: EtapaProcesso | null;
  onClearHighlight: () => void;
  onSelectOrder: (orderId: string) => void;
  onEditOrder: (orderId: string) => void;
  onAdvanceStage: (orderId: string) => void;
  onMoveToStage: (orderId: string, stage: EtapaProcesso) => void;
}

export function PipelineView({
  orders,
  todayISO,
  nowISO,
  highlightedStage,
  onClearHighlight,
  onSelectOrder,
  onEditOrder,
  onAdvanceStage,
  onMoveToStage,
}: PipelineViewProps) {
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('todas');
  const [onlyOccupied, setOnlyOccupied] = useState<boolean>(false);

  const ordersByStage = useMemo(() => {
    const map = new Map<EtapaProcesso, PedidoProducao[]>();
    for (const etapa of ETAPAS_PROCESSO) {
      map.set(etapa, []);
    }
    for (const order of orders) {
      const list = map.get(order.etapaAtual);
      if (list) list.push(order);
    }
    return map;
  }, [orders]);

  const visiblePhases = useMemo(() => {
    if (selectedPhaseId === 'todas') return MACRO_FASES;
    return MACRO_FASES.filter((p) => p.id === selectedPhaseId);
  }, [selectedPhaseId]);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Esteira de Produção ({ETAPAS_PROCESSO.length} Etapas)
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Acompanhe cada pedido da entrada até a entrega e movimente etapas em tempo real.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 select-none shrink-0">
            <input
              type="checkbox"
              checked={onlyOccupied}
              onChange={(e) => setOnlyOccupied(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Somente etapas com pedidos
          </label>
        </div>

        <div
          role="group"
          aria-label="Filtrar por macro-fase"
          className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
        >
          <button
            type="button"
            onClick={() => {
              setSelectedPhaseId('todas');
              onClearHighlight();
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedPhaseId === 'todas'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todas ({ETAPAS_PROCESSO.length})
          </button>
          {MACRO_FASES.map((fase) => (
            <button
              key={fase.id}
              type="button"
              onClick={() => {
                setSelectedPhaseId(fase.id);
                onClearHighlight();
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedPhaseId === fase.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {fase.nome}
            </button>
          ))}
        </div>
      </div>

      {highlightedStage && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
          <span>
            Etapa em destaque: <strong className="font-semibold">{highlightedStage}</strong>
          </span>
          <button
            type="button"
            onClick={onClearHighlight}
            className="font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            Mostrar todas
          </button>
        </div>
      )}

      <div className="space-y-8">
        {visiblePhases.map((fase) => {
          const faseEtapas = fase.etapas.filter((etapa) => {
            if (highlightedStage && etapa !== highlightedStage) return false;
            if (onlyOccupied && (ordersByStage.get(etapa)?.length ?? 0) === 0) return false;
            return true;
          });

          if (faseEtapas.length === 0) return null;

          const totalInPhase = fase.etapas.reduce(
            (sum, etapa) => sum + (ordersByStage.get(etapa)?.length ?? 0),
            0
          );

          return (
            <section key={fase.id} aria-labelledby={`phase-${fase.id}`} className="space-y-3">
              <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
                <h2 id={`phase-${fase.id}`} className="text-base font-semibold text-slate-900">
                  {fase.nome}
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {totalInPhase} {totalInPhase === 1 ? 'pedido ativo' : 'pedidos ativos'}
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                {faseEtapas.map((etapa) => {
                  const stageNum = getStageIndex(etapa) + 1;
                  const stageOrders = ordersByStage.get(etapa) ?? [];
                  const isHighlighted = highlightedStage === etapa;

                  return (
                    <div
                      key={etapa}
                      className={`p-4 transition-colors ${isHighlighted ? 'bg-blue-50/40' : ''}`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start gap-4">
                        {/* Stage Identity Column */}
                        <div className="md:w-64 shrink-0">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono tabular-nums text-xs font-semibold text-slate-400">
                              {String(stageNum).padStart(2, '0')}
                            </span>
                            <h3 className="text-sm font-semibold text-slate-900">{etapa}</h3>
                          </div>
                          <p className="mt-1 pl-6 text-xs font-mono tabular-nums text-slate-500">
                            {stageOrders.length === 0
                              ? 'Sem pedidos nesta etapa'
                              : `${stageOrders.length} ${
                                  stageOrders.length === 1 ? 'pedido' : 'pedidos'
                                }`}
                          </p>
                        </div>

                        {/* Active Orders in Stage */}
                        <div className="flex-1 min-w-0">
                          {stageOrders.length === 0 ? (
                            <p className="text-xs text-slate-400 py-1">—</p>
                          ) : (
                            <div className="divide-y divide-slate-100">
                              {stageOrders.map((order) => {
                                const deadline = getDeliveryDeadlineSummary(order, todayISO);
                                const stagnation = getStageStagnationInfo(order, nowISO);
                                const blocked = isOrderLayoutBlocked(order);

                                return (
                                  <div
                                    key={order.id}
                                    className="py-2.5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                                  >
                                    <div className="min-w-0 space-y-1">
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <button
                                          type="button"
                                          onClick={() => onSelectOrder(order.id)}
                                          className="font-mono tabular-nums text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                                        >
                                          {order.codigo}
                                        </button>
                                        <span className="text-slate-300" aria-hidden="true">
                                          ·
                                        </span>
                                        <span className="text-sm font-medium text-slate-900">
                                          {order.cliente}
                                        </span>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                        <StatusGeralLabel status={order.status} />
                                        <PrazoAlert summary={deadline} />
                                        <StagnationAlert info={stagnation} />
                                        {blocked && (
                                          <span className="inline-flex items-center gap-1 text-red-700 font-medium whitespace-nowrap">
                                            <Lock className="w-3 h-3" aria-hidden="true" />
                                            Bloqueado por layout
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                                        <span>{order.produto}</span>
                                        <span className="text-slate-300" aria-hidden="true">
                                          ·
                                        </span>
                                        <span className="font-mono tabular-nums text-slate-700">
                                          {order.pecasConcluidas}/{order.pecasPrevistas} peças
                                        </span>
                                        <span className="text-slate-300" aria-hidden="true">
                                          ·
                                        </span>
                                        <span className="font-mono tabular-nums">
                                          Prazo {formatDateBR(order.prazoEntrega)}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => onEditOrder(order.id)}
                                        aria-label={`Editar pedido ${order.codigo}`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 bg-blue-50/50 hover:bg-blue-100/70 rounded-md transition-colors whitespace-nowrap shrink-0"
                                      >
                                        <Pencil className="w-3 h-3" aria-hidden="true" />
                                        Editar
                                      </button>

                                      <label htmlFor={`move-${order.id}`} className="sr-only">
                                        Mover {order.codigo} para outra etapa
                                      </label>
                                      <select
                                        id={`move-${order.id}`}
                                        value={order.etapaAtual}
                                        onChange={(e) =>
                                          onMoveToStage(order.id, e.target.value as EtapaProcesso)
                                        }
                                        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 max-w-[200px]"
                                      >
                                        {ETAPAS_PROCESSO.map((opt, idx) => (
                                          <option key={opt} value={opt}>
                                            {String(idx + 1).padStart(2, '0')}. {opt}
                                          </option>
                                        ))}
                                      </select>

                                      {order.status !== 'Concluído' && (
                                        <button
                                          type="button"
                                          onClick={() => onAdvanceStage(order.id)}
                                          aria-label={`Avançar ${order.codigo} para próxima etapa`}
                                          className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                            blocked &&
                                            order.etapaAtual === 'Layout enviado para aprovação'
                                              ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                                              : 'bg-slate-900 text-white hover:bg-slate-800'
                                          }`}
                                        >
                                          Avançar
                                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
