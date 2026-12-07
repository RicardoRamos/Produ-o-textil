import { CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatDateBR } from '../domain/productionRules';
import {
  ETAPAS_PROCESSO,
  type EtapaProcesso,
  type PedidoProducao,
  type RetrabalhoRegistro,
} from '../domain/types';

interface ReworksViewProps {
  orders: PedidoProducao[];
  reworks: RetrabalhoRegistro[];
  aprovacaoMedia: number;
  onCreateRework: (payload: {
    pedidoId: string;
    etapaOrigem: EtapaProcesso;
    causaRaiz: string;
    pecasAfetadas: number;
    responsavelCorrecao: string;
  }) => void;
  onResolveRework: (reworkId: string) => void;
  onUpdateQcRate: (orderId: string, rate: number) => void;
}

export function ReworksView({
  orders,
  reworks,
  aprovacaoMedia,
  onCreateRework,
  onResolveRework,
  onUpdateQcRate,
}: ReworksViewProps) {
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Aberto' | 'Resolvido'>('Todos');
  const [showForm, setShowForm] = useState(false);

  const [pedidoId, setPedidoId] = useState(orders[0]?.id ?? '');
  const [etapaOrigem, setEtapaOrigem] = useState<EtapaProcesso>('Costura/montagem');
  const [pecasAfetadas, setPecasAfetadas] = useState('10');
  const [responsavelCorrecao, setResponsavelCorrecao] = useState('');
  const [causaRaiz, setCausaRaiz] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredReworks = reworks.filter((r) =>
    statusFilter === 'Todos' ? true : r.status === statusFilter
  );

  const openCount = reworks.filter((r) => r.status === 'Aberto').length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const qty = Number(pecasAfetadas);
    if (!pedidoId) {
      setFormError('Selecione um pedido para registrar o retrabalho.');
      return;
    }
    if (!causaRaiz.trim()) {
      setFormError('Descreva a causa raiz do retrabalho.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Informe a quantidade de peças afetadas (maior que zero).');
      return;
    }

    onCreateRework({
      pedidoId,
      etapaOrigem,
      causaRaiz,
      pecasAfetadas: qty,
      responsavelCorrecao,
    });
    setFormError(null);
    setCausaRaiz('');
    setPecasAfetadas('10');
    setResponsavelCorrecao('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Retrabalhos e Controle de Qualidade
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Registre desvios, acompanhe a causa raiz e monitore a taxa média de aprovação QC.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Registrar Retrabalho
        </button>
      </div>

      {/* Summary Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Retrabalhos abertos
          </p>
          <p
            className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${
              openCount > 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {openCount}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Aprovação média QC
          </p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {aprovacaoMedia}%
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total de ocorrências registradas
          </p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {reworks.length}
          </p>
        </div>
      </div>

      {/* New Rework Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Nova ocorrência de retrabalho
          </h2>
          {formError && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 px-3 py-2 rounded-md border border-red-200 dark:border-red-800/80"
            >
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="rw-order"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Pedido
              </label>
              <select
                id="rw-order"
                value={pedidoId}
                onChange={(e) => setPedidoId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
              >
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.cliente} — {o.codigo}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="rw-stage"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Etapa de origem
              </label>
              <select
                id="rw-stage"
                value={etapaOrigem}
                onChange={(e) => setEtapaOrigem(e.target.value as EtapaProcesso)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
              >
                {ETAPAS_PROCESSO.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="rw-qty"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Peças afetadas
              </label>
              <input
                id="rw-qty"
                type="number"
                min={1}
                value={pecasAfetadas}
                onChange={(e) => setPecasAfetadas(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="rw-owner"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Responsável pela correção
              </label>
              <input
                id="rw-owner"
                type="text"
                value={responsavelCorrecao}
                onChange={(e) => setResponsavelCorrecao(e.target.value)}
                placeholder="Ex.: Lucas Mendes"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="rw-cause"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Causa raiz e ação corretiva
            </label>
            <input
              id="rw-cause"
              type="text"
              value={causaRaiz}
              onChange={(e) => setCausaRaiz(e.target.value)}
              placeholder="Descreva o defeito encontrado (costura, estampa, tonalidade, medida)..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 dark:bg-blue-600 hover:bg-blue-800 dark:hover:bg-blue-500 rounded-md"
            >
              Salvar Retrabalho
            </button>
          </div>
        </form>
      )}

      {/* Rework Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Ocorrências de retrabalho
          </h2>
          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
            {(['Todos', 'Aberto', 'Resolvido'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  statusFilter === tab
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredReworks.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhum registro de retrabalho nesta categoria.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredReworks.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="text-base font-bold tracking-tight text-slate-950 dark:text-white">
                      {item.cliente}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400">
                      {item.codigoPedido}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    {item.status === 'Aberto' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        Aberto
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Resolvido
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{item.causaRaiz}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Origem: {item.etapaOrigem} ·{' '}
                    <span className="font-mono tabular-nums">{item.pecasAfetadas} peças</span> ·
                    Responsável: {item.responsavelCorrecao} · Aberto em{' '}
                    {formatDateBR(item.criadoEm)}
                  </p>
                </div>

                {item.status === 'Aberto' && (
                  <button
                    type="button"
                    onClick={() => onResolveRework(item.id)}
                    aria-label={`Concluir retrabalho de ${item.codigoPedido}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 dark:bg-emerald-600 hover:bg-emerald-800 dark:hover:bg-emerald-500 rounded-md transition-colors whitespace-nowrap shrink-0 self-start lg:self-center"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Concluir Retrabalho
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* QC Rate Table per Order */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Índice de aprovação QC por pedido
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-5 pr-3">Cliente</th>
                <th className="py-2.5 px-3">Pedido</th>
                <th className="py-2.5 px-3">Etapa atual</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Aprovação QC (%)</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="border-b border-slate-100 dark:border-slate-800/80 last:border-b-0"
                >
                  <td className="py-2.5 pl-5 pr-3 text-[15px] font-bold tracking-tight text-slate-950 dark:text-white">
                    {order.cliente}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400">
                    {order.codigo}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400">
                    {order.etapaAtual}
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right">
                    <label htmlFor={`qc-rate-${order.id}`} className="sr-only">
                      Taxa de aprovação QC para {order.codigo}
                    </label>
                    <input
                      id={`qc-rate-${order.id}`}
                      type="number"
                      min={0}
                      max={100}
                      value={order.taxaAprovacaoQc ?? ''}
                      placeholder="—"
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') return;
                        const num = Math.max(0, Math.min(100, Number(val)));
                        if (Number.isFinite(num)) {
                          onUpdateQcRate(order.id, num);
                        }
                      }}
                      className="w-20 px-2 py-1 text-right font-mono tabular-nums text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
