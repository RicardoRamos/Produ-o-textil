import { History, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { formatDateBR } from '../domain/productionRules';
import type { AlteracaoProducao, PedidoProducao, TipoAlteracao } from '../domain/types';

interface ChangesViewProps {
  orders: PedidoProducao[];
  alteracoes: AlteracaoProducao[];
  preselectedOrderId?: string | null;
  onClearPreselectedOrder?: () => void;
  onRegisterChange: (payload: {
    pedidoId: string;
    tipo: TipoAlteracao;
    descricao: string;
    responsavel: string;
    moverParaAcompanhamento: boolean;
  }) => void;
  onSelectOrder: (orderId: string) => void;
}

const TIPOS_ALTERACAO: readonly TipoAlteracao[] = ['Layout', 'Arte', 'Arte e Layout'];

function formatDateTimeBR(iso: string): string {
  try {
    const d = new Date(iso);
    const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `${formatDateBR(iso)} às ${time}`;
  } catch {
    return formatDateBR(iso);
  }
}

export function ChangesView({
  orders,
  alteracoes,
  preselectedOrderId = null,
  onClearPreselectedOrder,
  onRegisterChange,
  onSelectOrder,
}: ChangesViewProps) {
  const [pedidoId, setPedidoId] = useState<string>(() => preselectedOrderId || orders[0]?.id || '');
  const [tipo, setTipo] = useState<TipoAlteracao>('Layout');
  const [responsavel, setResponsavel] = useState('');
  const [descricao, setDescricao] = useState('');
  const [moverParaAcompanhamento, setMoverParaAcompanhamento] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TipoAlteracao | 'Todos'>('Todos');

  useEffect(() => {
    if (preselectedOrderId) {
      setPedidoId(preselectedOrderId);
      const found = orders.find((o) => o.id === preselectedOrderId);
      if (found) {
        setResponsavel(found.responsavel);
      }
      onClearPreselectedOrder?.();
    }
  }, [preselectedOrderId, orders, onClearPreselectedOrder]);

  useEffect(() => {
    if (!pedidoId && orders.length > 0) {
      setPedidoId(orders[0].id);
    }
  }, [pedidoId, orders]);

  const selectedOrderObj = useMemo(
    () => orders.find((o) => o.id === pedidoId) ?? null,
    [orders, pedidoId]
  );

  const stats = useMemo(() => {
    const total = alteracoes.length;
    const emAcompanhamento = orders.filter(
      (o) =>
        o.etapaAtual === 'Acompanhamento de alterações' ||
        o.layout.etapaVisual === 'Acompanhamento de alterações'
    ).length;
    const deLayout = alteracoes.filter(
      (a) => a.tipo === 'Layout' || a.tipo === 'Arte e Layout'
    ).length;
    const deArte = alteracoes.filter(
      (a) => a.tipo === 'Arte' || a.tipo === 'Arte e Layout'
    ).length;
    return { total, emAcompanhamento, deLayout, deArte };
  }, [alteracoes, orders]);

  const filteredChanges = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alteracoes.filter((item) => {
      if (typeFilter !== 'Todos' && item.tipo !== typeFilter) return false;
      if (!q) return true;
      const haystack =
        `${item.codigoPedido} ${item.cliente} ${item.descricao} ${item.responsavel} ${item.versaoAnterior} ${item.versaoNova}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [alteracoes, search, typeFilter]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pedidoId) {
      setFormError('Selecione um pedido para registrar a alteração.');
      return;
    }
    if (!descricao.trim()) {
      setFormError('Descreva o que foi alterado na arte ou no layout.');
      return;
    }

    setFormError(null);
    onRegisterChange({
      pedidoId,
      tipo,
      descricao: descricao.trim(),
      responsavel: responsavel.trim() || selectedOrderObj?.responsavel || '',
      moverParaAcompanhamento,
    });
    setDescricao('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Acompanhamento e Registro de Alterações
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Histórico completo de revisões de arte e layout na produção, com registro manual e automático.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {filteredChanges.length} de {alteracoes.length} registros
        </span>
      </div>

      {/* 4-column summary strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-200 dark:divide-slate-800">
          <div className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Alterações registradas
            </p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
              {stats.total}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pedidos em acompanhamento
            </p>
            <p
              className={`mt-1.5 text-2xl font-semibold font-mono tabular-nums ${
                stats.emAcompanhamento > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {stats.emAcompanhamento}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Alterações de layout
            </p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-blue-700 dark:text-blue-400">
              {stats.deLayout}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Alterações de arte
            </p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
              {stats.deArte}
            </p>
          </div>
        </div>
      </div>

      {/* Register new change form */}
      <section
        aria-labelledby="heading-registrar-alteracao"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="heading-registrar-alteracao"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            Registrar nova alteração de arte ou layout
          </h2>
          {selectedOrderObj && (
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Versão atual de {selectedOrderObj.codigo}: {selectedOrderObj.layout.versao}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label
                htmlFor="alt-pedido"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Pedido *
              </label>
              <select
                id="alt-pedido"
                value={pedidoId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setPedidoId(nextId);
                  const found = orders.find((o) => o.id === nextId);
                  if (found) setResponsavel(found.responsavel);
                }}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.cliente} · {o.codigo} ({o.layout.versao})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="alt-tipo"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Tipo de alteração *
              </label>
              <select
                id="alt-tipo"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoAlteracao)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {TIPOS_ALTERACAO.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="alt-resp"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Responsável pelo ajuste
              </label>
              <input
                id="alt-resp"
                type="text"
                value={responsavel}
                onChange={(e) => setResponsavel(e.target.value)}
                placeholder={selectedOrderObj?.responsavel || 'Ex.: Diego Almeida'}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="alt-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Descrição da alteração *
            </label>
            <textarea
              id="alt-desc"
              rows={2}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva o ajuste solicitado na arte, cores, medidas, posicionamento ou mockup..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
              {formError}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={moverParaAcompanhamento}
                onChange={(e) => setMoverParaAcompanhamento(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700 dark:text-blue-500 focus:ring-blue-500"
              />
              Mover pedido para &ldquo;Acompanhamento de alterações&rdquo; e bloquear produção até nova aprovação
            </label>

            <button
              type="submit"
              disabled={orders.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 dark:bg-blue-600 hover:bg-blue-800 dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Registrar Alteração
            </button>
          </div>
        </form>
      </section>

      {/* Filter + History List */}
      <section aria-labelledby="heading-historico-alteracoes" className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="search-alteracoes" className="sr-only">
              Buscar no registro de alterações
            </label>
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="search-alteracoes"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por pedido, cliente, responsável ou descrição..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar alterações por tipo"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start"
          >
            {(['Todos', ...TIPOS_ALTERACAO] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setTypeFilter(opt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === opt
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
          {filteredChanges.length === 0 ? (
            <div className="p-10 text-center space-y-1.5">
              <History
                className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Nenhuma alteração encontrada para o filtro atual.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Toda troca de arte, mockup ou ajuste registrado na produção aparece automaticamente aqui.
              </p>
            </div>
          ) : (
            filteredChanges.map((item) => (
              <article key={item.id} className="p-4 sm:p-5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <button
                      type="button"
                      onClick={() => onSelectOrder(item.pedidoId)}
                      className="text-base font-bold tracking-tight text-slate-950 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 transition-colors text-left"
                    >
                      {item.cliente}
                    </button>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectOrder(item.pedidoId)}
                      className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      {item.codigoPedido}
                    </button>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        item.tipo === 'Arte'
                          ? 'text-blue-700 dark:text-blue-400'
                          : item.tipo === 'Layout'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {item.tipo}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {item.versaoAnterior} → {item.versaoNova}
                    </span>
                  </div>

                  <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                    {formatDateTimeBR(item.criadoEm)}
                  </span>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {item.descricao}
                </p>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>Responsável: {item.responsavel}</span>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span>Etapa: {item.etapaNoMomento}</span>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    Registro {item.origem === 'Automático' ? 'automático' : 'manual'}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
