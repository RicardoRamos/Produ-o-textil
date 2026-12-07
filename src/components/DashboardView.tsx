import { ArrowUpRight } from 'lucide-react';
import type { AppTab, AtencaoItem, DashboardMetrics } from '../domain/types';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  lastUpdatedAt: string;
  onDrillDown: (tab: AppTab, preset: string) => void;
  onSelectStage: (stage: string) => void;
}

function formatTimeBR(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export function DashboardView({
  metrics,
  lastUpdatedAt,
  onDrillDown,
  onSelectStage,
}: DashboardViewProps) {
  const productionKpis = [
    {
      label: 'Pedidos abertos',
      value: metrics.pedidosAbertos.toLocaleString('pt-BR'),
      tone: 'text-slate-900 dark:text-white',
      sub: 'Em carteira ativa',
      action: () => onDrillDown('pedidos', 'abertos'),
    },
    {
      label: 'Pedidos atrasados',
      value: metrics.pedidosAtrasados.toLocaleString('pt-BR'),
      tone:
        metrics.pedidosAtrasados > 0
          ? 'text-red-700 dark:text-red-400'
          : 'text-slate-900 dark:text-white',
      sub: 'Prazo vencido',
      action: () => onDrillDown('pedidos', 'risco:Atrasado'),
    },
    {
      label: 'Pedidos em risco',
      value: metrics.pedidosEmRisco.toLocaleString('pt-BR'),
      tone:
        metrics.pedidosEmRisco > 0
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-slate-900 dark:text-white',
      sub: 'Entrega em até 2 dias',
      action: () => onDrillDown('pedidos', 'risco:Risco'),
    },
    {
      label: 'Aguardando material',
      value: metrics.aguardandoMaterial.toLocaleString('pt-BR'),
      tone:
        metrics.aguardandoMaterial > 0
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-slate-900 dark:text-white',
      sub: 'Pendência de suprimento',
      action: () => onDrillDown('pedidos', 'status:Aguardando material'),
    },
    {
      label: 'Retrabalhos abertos',
      value: metrics.retrabalhosAbertos.toLocaleString('pt-BR'),
      tone:
        metrics.retrabalhosAbertos > 0
          ? 'text-red-700 dark:text-red-400'
          : 'text-emerald-700 dark:text-emerald-400',
      sub: 'Correções em andamento',
      action: () => onDrillDown('retrabalhos', 'status:Aberto'),
    },
    {
      label: 'Aprovação média',
      value: `${metrics.aprovacaoMedia}%`,
      tone:
        metrics.aprovacaoMedia >= 95
          ? 'text-emerald-700 dark:text-emerald-400'
          : 'text-slate-900 dark:text-white',
      sub: 'Índice de qualidade QC',
      action: () => onDrillDown('retrabalhos', 'todos'),
    },
    {
      label: 'Peças previstas',
      value: metrics.pecasPrevistas.toLocaleString('pt-BR'),
      tone: 'text-slate-900 dark:text-white',
      sub: 'Volume total programado',
      action: () => onDrillDown('pedidos', 'todos'),
    },
    {
      label: 'Peças concluídas',
      value: metrics.pecasConcluidas.toLocaleString('pt-BR'),
      tone: 'text-blue-700 dark:text-blue-400',
      sub: `${metrics.percentualPecasConcluidas}% do volume previsto`,
      action: () => onDrillDown('pedidos', 'todos'),
    },
  ];

  const visualKpis = [
    {
      label: 'Layouts pendentes',
      value: metrics.layoutsPendentes.toLocaleString('pt-BR'),
      tone:
        metrics.layoutsPendentes > 0
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-slate-900 dark:text-white',
      action: () => onDrillDown('layouts', 'pendente'),
    },
    {
      label: 'Layouts aprovados',
      value: metrics.layoutsAprovados.toLocaleString('pt-BR'),
      tone: 'text-emerald-700 dark:text-emerald-400',
      action: () => onDrillDown('layouts', 'aprovado'),
    },
    {
      label: 'Bloqueados por layout',
      value: metrics.bloqueadosPorLayout.toLocaleString('pt-BR'),
      tone:
        metrics.bloqueadosPorLayout > 0
          ? 'text-red-700 dark:text-red-400'
          : 'text-slate-900 dark:text-white',
      action: () => onDrillDown('layouts', 'bloqueado'),
    },
    {
      label: 'Divergências visuais',
      value: metrics.divergenciasVisuais.toLocaleString('pt-BR'),
      tone:
        metrics.divergenciasVisuais > 0
          ? 'text-red-700 dark:text-red-400'
          : 'text-slate-900 dark:text-white',
      action: () => onDrillDown('layouts', 'divergencia'),
    },
  ];

  const renderAttentionRow = (item: AtencaoItem) => {
    const isUrgent = item.qtd > 0;
    return (
      <tr
        key={item.id}
        className="border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
      >
        <td className="py-2.5 pr-3 text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
          <button
            type="button"
            onClick={() => onDrillDown(item.targetTab, item.filterPreset)}
            className="text-left hover:text-blue-700 dark:hover:text-blue-400 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:underline whitespace-nowrap"
          >
            <span>{item.verificar}</span>
            <ArrowUpRight
              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
              aria-hidden="true"
            />
          </button>
        </td>
        <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell">
          {item.criterio}
        </td>
        <td
          className={`py-2.5 px-3 text-right font-mono tabular-nums text-sm font-semibold ${
            isUrgent ? 'text-red-700 dark:text-red-400' : 'text-slate-400 dark:text-slate-600'
          }`}
        >
          {item.qtd}
        </td>
        <td className="py-2.5 pl-3 text-xs text-slate-600 dark:text-slate-400">
          {item.acaoSugerida}
        </td>
      </tr>
    );
  };

  const totalStages = metrics.resumoEtapas.length;
  const splitIndex = Math.ceil(totalStages / 2);
  const firstHalfStages = metrics.resumoEtapas.slice(0, splitIndex);
  const secondHalfStages = metrics.resumoEtapas.slice(splitIndex);

  return (
    <div className="space-y-8">
      {/* Page Title & Live Sync Timestamp */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Dashboard de Produção Têxtil
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Acompanhamento em tempo real das {totalStages} etapas produtivas, alterações de layout e qualidade.
          </p>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
          Atualizado às {formatTimeBR(lastUpdatedAt)}
        </p>
      </div>

      {/* Block 1: 8 Production KPIs in a clean hairline structural grid */}
      <section aria-label="Indicadores principais de produção">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y divide-slate-200 dark:divide-slate-800">
            {productionKpis.map((kpi) => (
              <button
                key={kpi.label}
                type="button"
                onClick={kpi.action}
                className="text-left p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className={`mt-2 text-3xl font-semibold font-mono tabular-nums ${kpi.tone}`}>
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.sub}</p>
              </button>
            ))}
          </div>
          {/* Overall piece progress bar */}
          <div className="px-5 py-3 bg-slate-50/60 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Avanço físico de peças ({metrics.pecasConcluidas.toLocaleString('pt-BR')} /{' '}
              {metrics.pecasPrevistas.toLocaleString('pt-BR')})
            </span>
            <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
              <div
                className="h-full bg-blue-700 dark:bg-blue-500 transition-transform origin-left duration-200"
                style={{ width: `${Math.min(100, metrics.percentualPecasConcluidas)}%` }}
              />
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
              {metrics.percentualPecasConcluidas}% concluído
            </span>
          </div>
        </div>
      </section>

      {/* Block 2: Pedidos que exigem atenção + Resumo por Status Geral */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section
          aria-labelledby="heading-atencao-pedidos"
          className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col"
        >
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2
              id="heading-atencao-pedidos"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Pedidos que exigem atenção
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Clique para filtrar pedidos
            </span>
          </div>
          <div className="overflow-x-auto mt-1 flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Verificar</th>
                  <th className="py-2 px-3 hidden sm:table-cell">Critério</th>
                  <th className="py-2 px-3 text-right">Qtd.</th>
                  <th className="py-2 pl-3">Ação sugerida</th>
                </tr>
              </thead>
              <tbody>{metrics.atencaoPedidos.map(renderAttentionRow)}</tbody>
            </table>
          </div>
        </section>

        <section
          aria-labelledby="heading-resumo-status"
          className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col"
        >
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2
              id="heading-resumo-status"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Resumo por Status Geral
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {metrics.pedidosAbertos} abertos
            </span>
          </div>
          <div className="overflow-x-auto mt-1 flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 px-3 text-right">Qtd.</th>
                  <th className="py-2 pl-3 text-right w-24">%</th>
                </tr>
              </thead>
              <tbody>
                {metrics.resumoStatus.map((row) => (
                  <tr
                    key={row.label}
                    className="border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="py-2 pr-3 text-sm text-slate-800 dark:text-slate-200">
                      <button
                        type="button"
                        onClick={() => onDrillDown('pedidos', `status:${row.label}`)}
                        className="text-left hover:text-blue-700 dark:hover:text-blue-400 focus-visible:outline-none focus-visible:underline"
                      >
                        {row.label}
                      </button>
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-sm font-medium text-slate-900 dark:text-white">
                      {row.qtd}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-12 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden hidden sm:block">
                          <div
                            className="h-full bg-slate-700 dark:bg-slate-400"
                            style={{ width: `${row.percent}%` }}
                          />
                        </div>
                        <span className="w-8 text-right">{row.percent}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Block 3: Resumo por Etapa Atual */}
      <section
        aria-labelledby="heading-resumo-etapas"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="heading-resumo-etapas"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            Resumo por Etapa Atual ({totalStages} etapas do processo)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Selecione qualquer etapa para inspecionar os pedidos na esteira
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 mt-2">
          {[firstHalfStages, secondHalfStages].map((half, halfIdx) => (
            <table key={halfIdx} className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-2 w-9">#</th>
                  <th className="py-2 px-2">Etapa</th>
                  <th className="py-2 px-2 text-right w-14">Qtd.</th>
                  <th className="py-2 pl-2 text-right w-24">%</th>
                </tr>
              </thead>
              <tbody>
                {half.map((row, idx) => {
                  const stageNum = halfIdx * splitIndex + idx + 1;
                  const hasOrders = row.qtd > 0;
                  return (
                    <tr
                      key={row.label}
                      className="border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <td className="py-2 pr-2 font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500">
                        {String(stageNum).padStart(2, '0')}
                      </td>
                      <td className="py-2 px-2 text-sm">
                        <button
                          type="button"
                          onClick={() => onSelectStage(row.label)}
                          className={`text-left hover:text-blue-700 dark:hover:text-blue-400 focus-visible:outline-none focus-visible:underline ${
                            hasOrders
                              ? 'font-semibold text-slate-900 dark:text-white'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {row.label}
                        </button>
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono tabular-nums text-sm ${
                          hasOrders
                            ? 'font-semibold text-blue-700 dark:text-blue-400'
                            : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {row.qtd}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-10 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden hidden sm:block">
                            <div
                              className="h-full bg-blue-700 dark:bg-blue-500"
                              style={{ width: `${row.percent}%` }}
                            />
                          </div>
                          <span className="w-8 text-right">{row.percent}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}
        </div>
      </section>

      {/* Block 4: Controle Visual de Layouts e Aprovações */}
      <section aria-labelledby="heading-controle-visual" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h2
            id="heading-controle-visual"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            Controle Visual de Layouts e Aprovações
          </h2>
          <button
            type="button"
            onClick={() => onDrillDown('layouts', 'todos')}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 inline-flex items-center gap-1 self-start sm:self-auto"
          >
            Abrir aba Layouts
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* 4 Visual KPIs */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-200 dark:divide-slate-800">
            {visualKpis.map((kpi) => (
              <button
                key={kpi.label}
                type="button"
                onClick={kpi.action}
                className="text-left p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${kpi.tone}`}>
                  {kpi.value}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Atenção visual dos pedidos + Etapas visuais */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
              Atenção visual dos pedidos
            </h3>
            <div className="overflow-x-auto mt-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Verificar</th>
                    <th className="py-2 px-3 hidden sm:table-cell">Critério</th>
                    <th className="py-2 px-3 text-right">Qtd.</th>
                    <th className="py-2 pl-3">Ação sugerida</th>
                  </tr>
                </thead>
                <tbody>{metrics.atencaoVisual.map(renderAttentionRow)}</tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
              Etapa visual dos pedidos
            </h3>
            <div className="overflow-x-auto mt-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Etapa visual</th>
                    <th className="py-2 px-2 text-right">Qtd.</th>
                    <th className="py-2 px-2 text-right">%</th>
                    <th className="py-2 pl-3">Observação</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.resumoEtapasVisuais.map((item) => (
                    <tr
                      key={item.etapa}
                      className="border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                        {item.etapa}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                        {item.qtd}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {item.percent}%
                      </td>
                      <td className="py-2.5 pl-3 text-xs text-slate-600 dark:text-slate-400">
                        {item.observacao}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
