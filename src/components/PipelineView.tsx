import { ArrowRight, Check, Columns3, List, Lock, Pencil, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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

type ViewMode = 'lista' | 'colunas';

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
  const [selectedStages, setSelectedStages] = useState<EtapaProcesso[]>(() =>
    highlightedStage ? [highlightedStage] : []
  );
  const [onlyOccupied, setOnlyOccupied] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('lista');

  // Sync drill-down stage from Dashboard into the multi-stage selector
  useEffect(() => {
    if (highlightedStage) {
      setSelectedPhaseId('todas');
      setOnlyOccupied(false);
      setSelectedStages([highlightedStage]);
    }
  }, [highlightedStage]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Map every stage (01..19) to its orders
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

  const selectedStageSet = useMemo(() => new Set(selectedStages), [selectedStages]);

  const activePhaseStagesSet = useMemo(() => {
    if (selectedPhaseId === 'todas') return null;
    const fase = MACRO_FASES.find((p) => p.id === selectedPhaseId);
    return fase ? new Set<EtapaProcesso>(fase.etapas) : null;
  }, [selectedPhaseId]);

  const toggleStageSelection = (etapa: EtapaProcesso) => {
    if (highlightedStage) {
      onClearHighlight();
    }
    if (activePhaseStagesSet && !activePhaseStagesSet.has(etapa)) {
      setSelectedPhaseId('todas');
    }
    setSelectedStages((prev) =>
      prev.includes(etapa) ? prev.filter((item) => item !== etapa) : [...prev, etapa]
    );
  };

  const handleSelectPhase = (phaseId: string) => {
    setSelectedPhaseId(phaseId);
    setSelectedStages([]);
    if (highlightedStage) {
      onClearHighlight();
    }
  };

  const handleClearAllFilters = () => {
    setSelectedPhaseId('todas');
    setSelectedStages([]);
    setOnlyOccupied(false);
    setSearchQuery('');
    if (highlightedStage) {
      onClearHighlight();
    }
  };

  const handleSelectOccupiedStages = () => {
    const occupied = ETAPAS_PROCESSO.filter(
      (etapa) => (ordersByStage.get(etapa)?.length ?? 0) > 0
    );
    setSelectedPhaseId('todas');
    setOnlyOccupied(false);
    setSelectedStages(occupied);
    if (highlightedStage) {
      onClearHighlight();
    }
  };

  const visibleStages = useMemo(() => {
    return ETAPAS_PROCESSO.filter((etapa, idx) => {
      const stageOrders = ordersByStage.get(etapa) ?? [];
      const isExplicitlySelected = selectedStageSet.has(etapa);

      if (selectedStages.length > 0 && !isExplicitlySelected) {
        return false;
      }

      if (activePhaseStagesSet && !activePhaseStagesSet.has(etapa)) {
        return false;
      }

      if (onlyOccupied && !isExplicitlySelected && stageOrders.length === 0) {
        return false;
      }

      if (normalizedQuery) {
        const stageText = `${String(idx + 1).padStart(2, '0')} ${etapa}`.toLowerCase();
        const matchesStage = stageText.includes(normalizedQuery);
        const matchesAnyOrder = stageOrders.some((order) =>
          `${order.codigo} ${order.cliente} ${order.produto} ${order.responsavel}`
            .toLowerCase()
            .includes(normalizedQuery)
        );
        if (!matchesStage && !matchesAnyOrder) {
          return false;
        }
      }

      return true;
    });
  }, [
    ordersByStage,
    selectedStageSet,
    selectedStages.length,
    activePhaseStagesSet,
    onlyOccupied,
    normalizedQuery,
  ]);

  const visibleStagesSet = useMemo(() => new Set(visibleStages), [visibleStages]);

  const hasActiveFilter =
    selectedPhaseId !== 'todas' ||
    selectedStages.length > 0 ||
    onlyOccupied ||
    normalizedQuery.length > 0;

  const getMovableOrdersForStage = (targetStage: EtapaProcesso) =>
    orders.filter((o) => o.etapaAtual !== targetStage);

  return (
    <div className="space-y-6">
      {/* Header & View Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Esteira de Produção ({ETAPAS_PROCESSO.length} Etapas)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Navegue por todas as {ETAPAS_PROCESSO.length} etapas, selecione uma ou mais etapas para
            focar e movimente pedidos em tempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyOccupied}
              onChange={(e) => setOnlyOccupied(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-blue-700 dark:text-blue-500 focus:ring-blue-500"
            />
            Somente com pedidos
          </label>

          <div
            role="group"
            aria-label="Modo de visualização da esteira"
            className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('lista')}
              aria-pressed={viewMode === 'lista'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'lista'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode('colunas')}
              aria-pressed={viewMode === 'colunas'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'colunas'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
              Colunas
            </button>
          </div>
        </div>
      </div>

      {/* Interactive 19-Stage Navigator & Selector Panel */}
      <section
        aria-label={`Mapa e seletor das ${ETAPAS_PROCESSO.length} etapas`}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
      >
        {/* Top Toolbar: Macro-Phases + Search */}
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filtrar por macro-fase"
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full"
          >
            <button
              type="button"
              onClick={() => handleSelectPhase('todas')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedPhaseId === 'todas' && selectedStages.length === 0
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Todas ({ETAPAS_PROCESSO.length})
            </button>
            {MACRO_FASES.map((fase) => {
              const firstNum = getStageIndex(fase.etapas[0]) + 1;
              const lastNum = getStageIndex(fase.etapas[fase.etapas.length - 1]) + 1;
              return (
                <button
                  key={fase.id}
                  type="button"
                  onClick={() => handleSelectPhase(fase.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedPhaseId === fase.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {fase.nome}{' '}
                  <span className="font-mono tabular-nums text-[11px] opacity-70">
                    ({String(firstNum).padStart(2, '0')}–{String(lastNum).padStart(2, '0')})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-72 shrink-0">
            <label htmlFor="pipeline-search" className="sr-only">
              Buscar etapa, pedido ou cliente
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="pipeline-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar etapa, código ou cliente..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* All 19 Stages Quick-Access Grid */}
        <div className="p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-slate-600 dark:text-slate-400">
              <strong className="font-semibold text-slate-900 dark:text-white">
                Mapa completo das {ETAPAS_PROCESSO.length} etapas:
              </strong>{' '}
              clique em uma ou mais etapas abaixo para selecionar exatamente o que deseja acompanhar.
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleSelectOccupiedStages}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Selecionar com pedidos
              </button>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  Mostrar todas ({ETAPAS_PROCESSO.length})
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-1.5">
            {ETAPAS_PROCESSO.map((etapa, idx) => {
              const count = ordersByStage.get(etapa)?.length ?? 0;
              const isSelected = selectedStageSet.has(etapa);
              const isInActivePhase = !activePhaseStagesSet || activePhaseStagesSet.has(etapa);
              const matchesSearch =
                !normalizedQuery ||
                `${String(idx + 1).padStart(2, '0')} ${etapa}`
                  .toLowerCase()
                  .includes(normalizedQuery) ||
                (ordersByStage.get(etapa) ?? []).some((order) =>
                  `${order.codigo} ${order.cliente} ${order.produto} ${order.responsavel}`
                    .toLowerCase()
                    .includes(normalizedQuery)
                );

              return (
                <button
                  key={etapa}
                  type="button"
                  onClick={() => toggleStageSelection(etapa)}
                  aria-pressed={isSelected}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isSelected
                      ? 'bg-slate-900 dark:bg-blue-600 border-slate-900 dark:border-blue-500 text-white'
                      : !isInActivePhase || !matchesSearch
                        ? 'bg-slate-50/50 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800/70 text-slate-400 dark:text-slate-600 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-700 dark:hover:text-slate-300'
                        : count > 0
                          ? 'bg-blue-50/50 dark:bg-blue-950/40 border-blue-200/80 dark:border-blue-800/80 text-slate-900 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-blue-950/70 hover:border-blue-300 dark:hover:border-blue-700'
                          : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                        isSelected
                          ? 'text-slate-300 dark:text-blue-100'
                          : count > 0
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-medium truncate" title={etapa}>
                      {etapa}
                    </span>
                  </span>

                  <span className="flex items-center gap-1 shrink-0">
                    {isSelected && (
                      <Check
                        className="w-3 h-3 text-blue-300 dark:text-white"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold ${
                        isSelected
                          ? 'text-white'
                          : count > 0
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Selection Footer Strip */}
        <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Exibindo{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {visibleStages.length}
            </strong>{' '}
            de {ETAPAS_PROCESSO.length} etapas
            {selectedStages.length > 0
              ? ` · ${selectedStages.length} ${
                  selectedStages.length === 1 ? 'selecionada' : 'selecionadas'
                }`
              : ''}
          </span>
          {selectedStages.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Ver todas as {ETAPAS_PROCESSO.length} etapas
            </button>
          )}
        </div>
      </section>

      {/* Empty Filter State */}
      {visibleStages.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Nenhuma etapa corresponde aos filtros aplicados.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Limpe a busca ou desmarque &ldquo;Somente com pedidos&rdquo; para exibir todas as{' '}
            {ETAPAS_PROCESSO.length} etapas do processo.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-md whitespace-nowrap"
            >
              Mostrar todas as {ETAPAS_PROCESSO.length} etapas
            </button>
          </div>
        </div>
      ) : viewMode === 'colunas' ? (
        /* Horizontal Kanban Columns View */
        <div className="overflow-x-auto pb-3 -mx-1 px-1">
          <div className="flex items-start gap-4 min-w-max">
            {visibleStages.map((etapa) => {
              const stageNum = getStageIndex(etapa) + 1;
              const stageOrders = ordersByStage.get(etapa) ?? [];
              const movableOrders = getMovableOrdersForStage(etapa);

              return (
                <section
                  key={etapa}
                  aria-label={`Etapa ${stageNum}: ${etapa}`}
                  className="w-80 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col"
                >
                  <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/60 rounded-t-lg">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                        {String(stageNum).padStart(2, '0')}
                      </span>
                      <h2
                        className="text-sm font-semibold text-slate-900 dark:text-white truncate"
                        title={etapa}
                      >
                        {etapa}
                      </h2>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                      {stageOrders.length}
                    </span>
                  </div>

                  <div className="p-3 space-y-3 flex-1">
                    {stageOrders.length === 0 ? (
                      <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
                        Sem pedidos nesta etapa
                      </p>
                    ) : (
                      stageOrders.map((order) => {
                        const deadline = getDeliveryDeadlineSummary(order, todayISO);
                        const stagnation = getStageStagnationInfo(order, nowISO);
                        const blocked = isOrderLayoutBlocked(order);

                        return (
                          <div
                            key={order.id}
                            className="p-3 bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-md space-y-2.5"
                          >
                            <div className="space-y-1">
                              <button
                                type="button"
                                onClick={() => onSelectOrder(order.id)}
                                className="block text-left text-[15px] font-bold tracking-tight text-slate-950 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 leading-snug transition-colors"
                              >
                                {order.cliente}
                              </button>
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onSelectOrder(order.id)}
                                  className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                                >
                                  {order.codigo}
                                </button>
                                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                                  {order.pecasConcluidas}/{order.pecasPrevistas} pç
                                </span>
                              </div>
                              <p
                                className="text-xs text-slate-500 dark:text-slate-400 truncate"
                                title={order.produto}
                              >
                                {order.produto}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                              <StatusGeralLabel status={order.status} />
                              <PrazoAlert summary={deadline} />
                              <StagnationAlert info={stagnation} />
                              {blocked && (
                                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-medium whitespace-nowrap">
                                  <Lock className="w-3 h-3" aria-hidden="true" />
                                  Bloq. layout
                                </span>
                              )}
                            </div>

                            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
                              <select
                                aria-label={`Mover ${order.codigo} para outra etapa`}
                                value={order.etapaAtual}
                                onChange={(e) =>
                                  onMoveToStage(order.id, e.target.value as EtapaProcesso)
                                }
                                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                {ETAPAS_PROCESSO.map((opt, idx) => (
                                  <option key={opt} value={opt}>
                                    {String(idx + 1).padStart(2, '0')}. {opt}
                                  </option>
                                ))}
                              </select>

                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onEditOrder(order.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/50 hover:bg-blue-100/70 dark:hover:bg-blue-900/60 rounded-md whitespace-nowrap"
                                >
                                  <Pencil className="w-3 h-3" aria-hidden="true" />
                                  Editar
                                </button>
                                {order.status !== 'Concluído' && (
                                  <button
                                    type="button"
                                    onClick={() => onAdvanceStage(order.id)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                                      blocked &&
                                      order.etapaAtual === 'Layout enviado para aprovação'
                                        ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/80 hover:bg-red-100 dark:hover:bg-red-900/60'
                                        : 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500'
                                    }`}
                                  >
                                    Avançar
                                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {movableOrders.length > 0 && (
                    <div className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 rounded-b-lg">
                      <select
                        aria-label={`Trazer pedido para etapa ${etapa}`}
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            onMoveToStage(e.target.value, etapa);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">+ Mover pedido para esta etapa...</option>
                        {movableOrders.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.cliente} · {o.codigo}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        /* Grouped List View Across All Visible Stages */
        <div className="space-y-8">
          {MACRO_FASES.map((fase) => {
            const faseEtapas = fase.etapas.filter((etapa) => visibleStagesSet.has(etapa));
            if (faseEtapas.length === 0) return null;

            const totalInPhase = faseEtapas.reduce(
              (sum, etapa) => sum + (ordersByStage.get(etapa)?.length ?? 0),
              0
            );

            return (
              <section key={fase.id} aria-labelledby={`phase-${fase.id}`} className="space-y-3">
                <div className="flex items-baseline justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h2
                    id={`phase-${fase.id}`}
                    className="text-base font-semibold text-slate-900 dark:text-white"
                  >
                    {fase.nome}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {faseEtapas.length} {faseEtapas.length === 1 ? 'etapa' : 'etapas'} ·{' '}
                    {totalInPhase} {totalInPhase === 1 ? 'pedido ativo' : 'pedidos ativos'}
                  </span>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
                  {faseEtapas.map((etapa) => {
                    const stageNum = getStageIndex(etapa) + 1;
                    const stageOrders = ordersByStage.get(etapa) ?? [];
                    const isSelected = selectedStageSet.has(etapa);
                    const movableOrders = getMovableOrdersForStage(etapa);

                    return (
                      <div
                        key={etapa}
                        className={`p-4 transition-colors ${
                          isSelected ? 'bg-blue-50/30 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-start gap-4">
                          {/* Stage Identity Column */}
                          <div className="md:w-64 shrink-0 space-y-2">
                            <div>
                              <div className="flex items-baseline gap-2.5">
                                <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400">
                                  {String(stageNum).padStart(2, '0')}
                                </span>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                  {etapa}
                                </h3>
                              </div>
                              <p className="mt-1 pl-6 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {stageOrders.length === 0
                                  ? 'Sem pedidos nesta etapa'
                                  : `${stageOrders.length} ${
                                      stageOrders.length === 1 ? 'pedido' : 'pedidos'
                                    }`}
                              </p>
                            </div>

                            {movableOrders.length > 0 && (
                              <div className="pl-6">
                                <select
                                  aria-label={`Trazer pedido para etapa ${etapa}`}
                                  value=""
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      onMoveToStage(e.target.value, etapa);
                                    }
                                  }}
                                  className="w-full max-w-[220px] px-2 py-1 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                  <option value="">+ Mover pedido para cá...</option>
                                  {movableOrders.map((o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.cliente} · {o.codigo}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>

                          {/* Active Orders in Stage */}
                          <div className="flex-1 min-w-0">
                            {stageOrders.length === 0 ? (
                              <p className="text-xs text-slate-400 dark:text-slate-600 py-1">—</p>
                            ) : (
                              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                {stageOrders.map((order) => {
                                  const deadline = getDeliveryDeadlineSummary(order, todayISO);
                                  const stagnation = getStageStagnationInfo(order, nowISO);
                                  const blocked = isOrderLayoutBlocked(order);

                                  return (
                                    <div
                                      key={order.id}
                                      className="py-3 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                                    >
                                      <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                                          <button
                                            type="button"
                                            onClick={() => onSelectOrder(order.id)}
                                            className="text-base font-bold tracking-tight text-slate-950 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 transition-colors text-left"
                                          >
                                            {order.cliente}
                                          </button>
                                          <span
                                            className="text-slate-300 dark:text-slate-600"
                                            aria-hidden="true"
                                          >
                                            ·
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => onSelectOrder(order.id)}
                                            className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                                          >
                                            {order.codigo}
                                          </button>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                          <StatusGeralLabel status={order.status} />
                                          <PrazoAlert summary={deadline} />
                                          <StagnationAlert info={stagnation} />
                                          {blocked && (
                                            <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-medium whitespace-nowrap">
                                              <Lock className="w-3 h-3" aria-hidden="true" />
                                              Bloqueado por layout
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                          <span>{order.produto}</span>
                                          <span
                                            className="text-slate-300 dark:text-slate-600"
                                            aria-hidden="true"
                                          >
                                            ·
                                          </span>
                                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                            {order.pecasConcluidas}/{order.pecasPrevistas} peças
                                          </span>
                                          <span
                                            className="text-slate-300 dark:text-slate-600"
                                            aria-hidden="true"
                                          >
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
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/50 hover:bg-blue-100/70 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap shrink-0"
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
                                          className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[200px]"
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
                                                ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/80 hover:bg-red-100 dark:hover:bg-red-900/60'
                                                : 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500'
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
      )}
    </div>
  );
}
