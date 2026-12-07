import {
  AlertTriangle,
  CheckCircle2,
  History,
  Link2,
  Lock,
  Unlock,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  hasMockupLayout,
  hasOriginalArt,
  isOrderLayoutBlocked,
} from '../domain/productionRules';
import {
  ETAPAS_VISUAIS,
  type AlteracaoProducao,
  type EtapaVisual,
  type LayoutAnexo,
  type PedidoProducao,
  type StatusLayout,
} from '../domain/types';
import { AttachmentPreviewModal } from './AttachmentPreviewModal';
import { LayoutImageSlot } from './LayoutImageSlot';
import { StatusLayoutLabel } from './StatusText';

interface LayoutsViewProps {
  orders: PedidoProducao[];
  alteracoes: AlteracaoProducao[];
  initialFilter: string | null;
  onClearFilter: () => void;
  onUpdateLayout: (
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
    }>,
    successMessage?: string
  ) => void;
  onSelectOrder: (orderId: string) => void;
  onOpenRegisterChange: (orderId: string) => void;
}

type LayoutFilterKey =
  | 'todos'
  | 'pendente'
  | 'aprovado'
  | 'bloqueado'
  | 'divergencia'
  | 'semArte'
  | 'semMockup';

interface LightboxState {
  orderCode: string;
  cliente: string;
  kindLabel: string;
  anexo: LayoutAnexo;
}

export function LayoutsView({
  orders,
  alteracoes,
  initialFilter,
  onClearFilter,
  onUpdateLayout,
  onSelectOrder,
  onOpenRegisterChange,
}: LayoutsViewProps) {
  const [localFilter, setLocalFilter] = useState<LayoutFilterKey>('todos');
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [arteDraft, setArteDraft] = useState('');
  const [mockupDraft, setMockupDraft] = useState('');
  const [notaDraft, setNotaDraft] = useState('');
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  const activeFilter: LayoutFilterKey =
    (initialFilter as LayoutFilterKey | null) ?? localFilter;

  const setFilter = (next: LayoutFilterKey) => {
    onClearFilter();
    setLocalFilter(next);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      switch (activeFilter) {
        case 'pendente':
          return (
            o.layout.statusLayout === 'Pendente' ||
            o.layout.statusLayout === 'Ajuste solicitado'
          );
        case 'aprovado':
          return o.layout.statusLayout === 'Aprovado';
        case 'bloqueado':
          return isOrderLayoutBlocked(o);
        case 'divergencia':
          return o.layout.divergenciaVisual;
        case 'semArte':
          return !hasOriginalArt(o.layout);
        case 'semMockup':
          return !hasMockupLayout(o.layout);
        default:
          return true;
      }
    });
  }, [orders, activeFilter]);

  const startEditingLinks = (order: PedidoProducao) => {
    setEditingOrderId(order.id);
    setArteDraft(order.layout.linkArteOriginal);
    setMockupDraft(order.layout.linkMockup);
    setNotaDraft(order.layout.notaDivergencia ?? '');
  };

  const saveLinks = (order: PedidoProducao) => {
    onUpdateLayout(
      order.id,
      {
        linkArteOriginal: arteDraft.trim(),
        linkMockup: mockupDraft.trim(),
        notaDivergencia: notaDraft.trim(),
      },
      `Referências visuais de ${order.codigo} atualizadas.`
    );
    setEditingOrderId(null);
  };

  const filterButtons: { key: LayoutFilterKey; label: string }[] = [
    { key: 'todos', label: 'Todos' },
    { key: 'pendente', label: 'Pendentes' },
    { key: 'aprovado', label: 'Aprovados' },
    { key: 'bloqueado', label: 'Bloqueados' },
    { key: 'divergencia', label: 'Divergências' },
    { key: 'semArte', label: 'Sem arte' },
    { key: 'semMockup', label: 'Sem mockup' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Controle Visual de Layouts e Aprovações
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Anexe artes, mockups e fichas em imagem ou PDF direto do celular ou computador, valide travas e aprove antes da produção.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {filteredOrders.length} de {orders.length} layouts
        </span>
      </div>

      {/* Filter Bar */}
      <div
        role="group"
        aria-label="Filtrar layouts"
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
      >
        {filterButtons.map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => setFilter(btn.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeFilter === btn.key
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Layouts List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              Nenhum layout encontrado neste filtro.
            </p>
            <button
              type="button"
              onClick={() => setFilter('todos')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              Ver todos os layouts
            </button>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const blocked = isOrderLayoutBlocked(order);
            const isEditing = editingOrderId === order.id;
            const orderChangesCount = alteracoes.filter((a) => a.pedidoId === order.id).length;

            return (
              <article key={order.id} className="p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                      <button
                        type="button"
                        onClick={() => onSelectOrder(order.id)}
                        className="text-left hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                      >
                        {order.cliente}
                      </button>
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <button
                        type="button"
                        onClick={() => onSelectOrder(order.id)}
                        className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        {order.codigo}
                      </button>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        Versão {order.layout.versao}
                      </span>
                      {orderChangesCount > 0 && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {orderChangesCount}{' '}
                            {orderChangesCount === 1 ? 'alteração' : 'alterações'}
                          </span>
                        </>
                      )}
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <StatusLayoutLabel status={order.layout.statusLayout} bloqueado={blocked} />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {order.produto} · Etapa atual de produção:{' '}
                      <strong className="font-medium text-slate-800 dark:text-slate-200">
                        {order.etapaAtual}
                      </strong>
                    </p>
                  </div>

                  {/* Primary Visual Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {order.layout.statusLayout !== 'Aprovado' ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayout(
                            order.id,
                            {
                              statusLayout: 'Aprovado',
                              bloqueiaProducao: false,
                              etapaVisual: 'Layout aprovado',
                            },
                            `Layout de ${order.codigo} aprovado e produção desbloqueada.`
                          )
                        }
                        aria-label={`Aprovar layout de ${order.codigo}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 dark:bg-emerald-600 hover:bg-emerald-800 dark:hover:bg-emerald-500 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Aprovar Layout
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayout(
                            order.id,
                            {
                              etapaVisual: 'Ficha visual liberada',
                            },
                            `Ficha visual de ${order.codigo} liberada para o chão de fábrica.`
                          )
                        }
                        disabled={order.layout.etapaVisual === 'Ficha visual liberada'}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {order.layout.etapaVisual === 'Ficha visual liberada'
                          ? 'Ficha visual liberada'
                          : 'Liberar Ficha Visual'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayout(
                          order.id,
                          { bloqueiaProducao: !order.layout.bloqueiaProducao },
                          order.layout.bloqueiaProducao
                            ? `Bloqueio de produção removido em ${order.codigo}.`
                            : `Bloqueio de produção ativado em ${order.codigo}.`
                        )
                      }
                      aria-label={`Alternar bloqueio de produção para ${order.codigo}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        order.layout.bloqueiaProducao
                          ? 'border-red-200 dark:border-red-800/80 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {order.layout.bloqueiaProducao ? (
                        <>
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          Bloqueia produção: Sim
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                          Bloqueia produção: Não
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayout(
                          order.id,
                          { divergenciaVisual: !order.layout.divergenciaVisual },
                          order.layout.divergenciaVisual
                            ? `Divergência visual encerrada em ${order.codigo}.`
                            : `Divergência visual sinalizada em ${order.codigo}.`
                        )
                      }
                      aria-label={`Alternar divergência visual para ${order.codigo}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        order.layout.divergenciaVisual
                          ? 'border-red-200 dark:border-red-800/80 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      {order.layout.divergenciaVisual ? 'Divergência: Sim' : 'Sem divergência'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRegisterChange(order.id)}
                      aria-label={`Registrar alteração de arte ou layout para ${order.codigo}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/50 hover:bg-blue-100/70 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <History className="w-3.5 h-3.5" aria-hidden="true" />
                      Registrar alteração
                    </button>
                  </div>
                </div>

                {/* Etapa Visual + Direct Image Attachment Slots */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="lg:col-span-3 space-y-2">
                    <div>
                      <label
                        htmlFor={`visual-stage-${order.id}`}
                        className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                      >
                        Etapa visual
                      </label>
                      <select
                        id={`visual-stage-${order.id}`}
                        value={order.layout.etapaVisual}
                        onChange={(e) =>
                          onUpdateLayout(
                            order.id,
                            { etapaVisual: e.target.value as EtapaVisual },
                            `Etapa visual de ${order.codigo} atualizada para "${e.target.value}".`
                          )
                        }
                        className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {ETAPAS_VISUAIS.map((item) => (
                          <option key={item.etapa} value={item.etapa}>
                            {item.etapa}
                          </option>
                        ))}
                      </select>
                    </div>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditingLinks(order)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400"
                      >
                        <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Editar links externos / nota
                      </button>
                    )}
                  </div>

                  <div className="lg:col-span-4">
                    <LayoutImageSlot
                      id={`upload-arte-${order.id}`}
                      label="Arte original"
                      emptyHint="PNG, JPG, SVG, PDF ou doc"
                      attachment={order.layout.arteAnexo}
                      linkUrl={order.layout.linkArteOriginal}
                      onAttach={(anexo) =>
                        onUpdateLayout(
                          order.id,
                          { arteAnexo: anexo },
                          `Arte original "${anexo.name}" anexada em ${order.codigo}.`
                        )
                      }
                      onRemoveAttachment={() =>
                        onUpdateLayout(
                          order.id,
                          { arteAnexo: null },
                          `Arquivo da arte original removido de ${order.codigo}.`
                        )
                      }
                      onPreview={(anexo) =>
                        setLightbox({
                          orderCode: order.codigo,
                          cliente: order.cliente,
                          kindLabel: 'Arte original',
                          anexo,
                        })
                      }
                    />
                  </div>

                  <div className="lg:col-span-5">
                    <LayoutImageSlot
                      id={`upload-mockup-${order.id}`}
                      label="Mockup / prova visual"
                      emptyHint="Foto, layout ou PDF"
                      attachment={order.layout.mockupAnexo}
                      linkUrl={order.layout.linkMockup}
                      onAttach={(anexo) =>
                        onUpdateLayout(
                          order.id,
                          { mockupAnexo: anexo },
                          `Mockup "${anexo.name}" anexado em ${order.codigo}.`
                        )
                      }
                      onRemoveAttachment={() =>
                        onUpdateLayout(
                          order.id,
                          { mockupAnexo: null },
                          `Arquivo do mockup removido de ${order.codigo}.`
                        )
                      }
                      onPreview={(anexo) =>
                        setLightbox({
                          orderCode: order.codigo,
                          cliente: order.cliente,
                          kindLabel: 'Mockup / prova visual',
                          anexo,
                        })
                      }
                    />
                  </div>
                </div>

                {order.layout.divergenciaVisual && order.layout.notaDivergencia && !isEditing && (
                  <div className="p-3 bg-red-50/70 dark:bg-red-950/50 border border-red-200 dark:border-red-800/80 rounded-md text-xs text-red-900 dark:text-red-200">
                    <strong className="font-semibold">Divergência registrada:</strong>{' '}
                    {order.layout.notaDivergencia}
                  </div>
                )}

                {isEditing && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`arte-${order.id}`}
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Link opcional da arte original (Drive / URL)
                        </label>
                        <input
                          id={`arte-${order.id}`}
                          type="text"
                          value={arteDraft}
                          onChange={(e) => setArteDraft(e.target.value)}
                          placeholder="https://..."
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`mockup-${order.id}`}
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Link opcional do mockup / layout (Drive / URL)
                        </label>
                        <input
                          id={`mockup-${order.id}`}
                          type="text"
                          value={mockupDraft}
                          onChange={(e) => setMockupDraft(e.target.value)}
                          placeholder="https://..."
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor={`nota-div-${order.id}`}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Observação de conferência / divergência visual
                      </label>
                      <input
                        id={`nota-div-${order.id}`}
                        type="text"
                        value={notaDraft}
                        onChange={(e) => setNotaDraft(e.target.value)}
                        placeholder="Descreva ajustes ou desvios identificados..."
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingOrderId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => saveLinks(order)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 dark:bg-blue-600 hover:bg-blue-800 dark:hover:bg-blue-500 rounded-md"
                      >
                        Salvar referências
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Shared Image & PDF Preview Modal */}
      <AttachmentPreviewModal
        title={lightbox ? `${lightbox.orderCode} · ${lightbox.kindLabel}` : ''}
        subtitle={lightbox?.cliente}
        anexo={lightbox?.anexo ?? null}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
