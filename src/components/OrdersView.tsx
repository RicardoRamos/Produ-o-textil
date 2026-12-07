import { ArrowRight, Lock, Pencil, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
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
  STATUS_GERAL_LIST,
  type EtapaProcesso,
  type PedidoProducao,
  type RiscoPrazo,
  type StatusGeral,
} from '../domain/types';
import { PrazoAlert, StagnationAlert, StatusGeralLabel } from './StatusText';

interface OrdersViewProps {
  orders: PedidoProducao[];
  todayISO: string;
  nowISO: string;
  initialFilterPreset: string | null;
  onClearPreset: () => void;
  onSelectOrder: (orderId: string) => void;
  onEditOrder: (orderId: string) => void;
  onAdvanceStage: (orderId: string) => void;
  onOpenNewOrder: () => void;
}

export function OrdersView({
  orders,
  todayISO,
  nowISO,
  initialFilterPreset,
  onClearPreset,
  onSelectOrder,
  onEditOrder,
  onAdvanceStage,
  onOpenNewOrder,
}: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusGeral | 'Todos'>('Todos');
  const [riskFilter, setRiskFilter] = useState<RiscoPrazo | 'Parado48h' | 'Todos'>('Todos');
  const [stageFilter, setStageFilter] = useState<EtapaProcesso | 'Todas'>('Todas');
  const [onlyNoOwner, setOnlyNoOwner] = useState(false);
  const [onlyOpen, setOnlyOpen] = useState(false);

  // Sync preset coming from Dashboard drill-downs
  const activePresetLabel = useMemo(() => {
    if (!initialFilterPreset || initialFilterPreset === 'todos') return null;
    if (initialFilterPreset === 'abertos') return 'Somente pedidos abertos';
    if (initialFilterPreset === 'semResponsavel') return 'Pedidos sem responsável';
    if (initialFilterPreset === 'parado48h') return 'Parados há mais de 48h na mesma etapa';
    if (initialFilterPreset.startsWith('risco:')) {
      return `Risco: ${initialFilterPreset.replace('risco:', '')}`;
    }
    if (initialFilterPreset.startsWith('status:')) {
      return `Status: ${initialFilterPreset.replace('status:', '')}`;
    }
    if (initialFilterPreset.startsWith('etapa:')) {
      return `Etapa: ${initialFilterPreset.replace('etapa:', '')}`;
    }
    return null;
  }, [initialFilterPreset]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((order) => {
      const deadline = getDeliveryDeadlineSummary(order, todayISO);
      const stagnation = getStageStagnationInfo(order, nowISO);

      // Apply dashboard preset first if present
      if (initialFilterPreset && initialFilterPreset !== 'todos') {
        if (initialFilterPreset === 'abertos' && order.status === 'Concluído') return false;
        if (initialFilterPreset === 'semResponsavel' && order.responsavel.trim() !== '') {
          return false;
        }
        if (initialFilterPreset === 'parado48h' && !stagnation.isStalled) {
          return false;
        }
        if (initialFilterPreset.startsWith('risco:')) {
          const targetRisk = initialFilterPreset.replace('risco:', '');
          if (deadline.risco !== targetRisk) return false;
        }
        if (initialFilterPreset.startsWith('status:')) {
          const targetStatus = initialFilterPreset.replace('status:', '');
          if (order.status !== targetStatus) return false;
        }
        if (initialFilterPreset.startsWith('etapa:')) {
          const targetStage = initialFilterPreset.replace('etapa:', '');
          if (order.etapaAtual !== targetStage) return false;
        }
      }

      if (onlyOpen && order.status === 'Concluído') return false;
      if (onlyNoOwner && order.responsavel.trim() !== '') return false;
      if (statusFilter !== 'Todos' && order.status !== statusFilter) return false;
      if (riskFilter === 'Parado48h' && !stagnation.isStalled) return false;
      if (riskFilter !== 'Todos' && riskFilter !== 'Parado48h' && deadline.risco !== riskFilter) {
        return false;
      }
      if (stageFilter !== 'Todas' && order.etapaAtual !== stageFilter) return false;

      if (query) {
        const haystack =
          `${order.codigo} ${order.cliente} ${order.produto} ${order.responsavel} ${order.etapaAtual}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [
    orders,
    todayISO,
    nowISO,
    initialFilterPreset,
    onlyOpen,
    onlyNoOwner,
    statusFilter,
    riskFilter,
    stageFilter,
    search,
  ]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'Todos' ||
    riskFilter !== 'Todos' ||
    stageFilter !== 'Todas' ||
    onlyNoOwner ||
    onlyOpen ||
    Boolean(activePresetLabel);

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('Todos');
    setRiskFilter('Todos');
    setStageFilter('Todas');
    setOnlyNoOwner(false);
    setOnlyOpen(false);
    onClearPreset();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Carteira de Pedidos
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Controle de prazo, responsável, volume de peças e avanço das {ETAPAS_PROCESSO.length}{' '}
            etapas.
          </p>
        </div>
        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          Exibindo {filteredOrders.length} de {orders.length} pedidos
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <label htmlFor="orders-search" className="sr-only">
              Buscar pedido por código, cliente ou produto
            </label>
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="orders-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, cliente, produto ou responsável..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-status" className="sr-only">
              Filtrar por status geral
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusGeral | 'Todos')}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Todos">Todos os status</option>
              {STATUS_GERAL_LIST.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-risk" className="sr-only">
              Filtrar por risco de prazo ou parada maior que 48h
            </label>
            <select
              id="filter-risk"
              value={riskFilter}
              onChange={(e) =>
                setRiskFilter(e.target.value as RiscoPrazo | 'Parado48h' | 'Todos')
              }
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Todos">Todos os alertas</option>
              <option value="Atrasado">Atrasados</option>
              <option value="Parado48h">Parados &gt; 48h</option>
              <option value="Risco">Risco (≤ 2 dias)</option>
              <option value="No prazo">No prazo</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-stage" className="sr-only">
              Filtrar por etapa atual
            </label>
            <select
              id="filter-stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as EtapaProcesso | 'Todas')}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Todas">Todas as {ETAPAS_PROCESSO.length} etapas</option>
              {ETAPAS_PROCESSO.map((et, i) => (
                <option key={et} value={et}>
                  {String(i + 1).padStart(2, '0')}. {et}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(activePresetLabel || hasActiveFilters) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <SlidersHorizontal
                className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400"
                aria-hidden="true"
              />
              <span>
                Filtro ativo:{' '}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {activePresetLabel ?? 'Filtros combinados'}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Limpar filtros
            </button>
          </div>
        )}
      </div>

      {/* High-Density Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              Nenhum pedido encontrado para os filtros aplicados.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ajuste os critérios de busca ou cadastre um novo pedido de produção têxtil.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Limpar filtros
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewOrder}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 dark:bg-blue-600 hover:bg-blue-800 dark:hover:bg-blue-500 rounded-md whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Novo Pedido
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 whitespace-nowrap">Cliente / Pedido</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Etapa atual</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Prazo / Risco</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Peças</th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap hidden 2xl:table-cell">
                    Responsável
                  </th>
                  <th className="py-2.5 pl-2.5 pr-4 text-right whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const deadline = getDeliveryDeadlineSummary(order, todayISO);
                  const stagnation = getStageStagnationInfo(order, nowISO);
                  const stageIdx = getStageIndex(order.etapaAtual) + 1;
                  const layoutBlocked = isOrderLayoutBlocked(order);
                  const pct =
                    order.pecasPrevistas > 0
                      ? Math.round((order.pecasConcluidas / order.pecasPrevistas) * 100)
                      : 0;

                  return (
                    <tr
                      key={order.id}
                      className="border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3.5 pl-4 pr-2 align-top max-w-[290px]">
                        <button
                          type="button"
                          onClick={() => onSelectOrder(order.id)}
                          className="text-left group focus-visible:outline-none w-full"
                        >
                          <p className="text-[15px] font-bold tracking-tight text-slate-950 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors leading-snug truncate">
                            {order.cliente}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 group-hover:underline whitespace-nowrap">
                              {order.codigo}
                            </span>
                            {layoutBlocked && (
                              <span
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 dark:text-red-400 whitespace-nowrap"
                                title="Bloqueado por aprovação de layout"
                              >
                                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                Bloq. layout
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {order.produto}
                            <span className="2xl:hidden">
                              {' '}·{' '}
                              <span
                                className={
                                  order.responsavel.trim()
                                    ? ''
                                    : 'text-red-700 dark:text-red-400 font-medium'
                                }
                              >
                                {order.responsavel.trim() || 'Sem responsável'}
                              </span>
                            </span>
                          </p>
                        </button>
                      </td>

                      <td className="py-3.5 px-2.5 align-top max-w-[205px]">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {order.etapaAtual}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {String(stageIdx).padStart(2, '0')}/{ETAPAS_PROCESSO.length}
                          </span>
                          <StagnationAlert info={stagnation} />
                        </div>
                      </td>

                      <td className="py-3.5 px-2.5 align-top">
                        <StatusGeralLabel status={order.status} />
                      </td>

                      <td className="py-3.5 px-2.5 align-top whitespace-nowrap">
                        <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatDateBR(order.prazoEntrega)}
                        </p>
                        <div className="mt-0.5">
                          <PrazoAlert summary={deadline} />
                        </div>
                      </td>

                      <td className="py-3.5 px-2.5 text-right align-top whitespace-nowrap">
                        <p className="font-mono tabular-nums text-sm font-medium text-slate-900 dark:text-white">
                          {order.pecasConcluidas.toLocaleString('pt-BR')} /{' '}
                          {order.pecasPrevistas.toLocaleString('pt-BR')}
                        </p>
                        <p className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {pct}%
                        </p>
                      </td>

                      <td className="py-3.5 px-2.5 align-top hidden 2xl:table-cell whitespace-nowrap">
                        <span
                          className={`text-sm ${
                            order.responsavel.trim()
                              ? 'text-slate-700 dark:text-slate-300'
                              : 'text-red-700 dark:text-red-400 font-medium'
                          }`}
                        >
                          {order.responsavel.trim() || 'Sem responsável'}
                        </span>
                      </td>

                      <td className="py-3.5 pl-2.5 pr-4 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditOrder(order.id)}
                            aria-label={`Editar pedido ${order.codigo}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/50 rounded-md hover:bg-blue-100/70 dark:hover:bg-blue-900/60 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order.id)}
                            aria-label={`Abrir detalhes de ${order.codigo}`}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                          >
                            Detalhes
                          </button>
                          {order.status !== 'Concluído' && (
                            <button
                              type="button"
                              onClick={() => onAdvanceStage(order.id)}
                              aria-label={`Avançar etapa de ${order.codigo}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                layoutBlocked &&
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
