import {
  AlertOctagon,
  ArrowRight,
  Calculator,
  Check,
  FileText,
  History,
  Lock,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  calculateEstimatedDeliveryDate,
  formatDateBR,
  getAttachmentExtensionLabel,
  getDeliveryDeadlineSummary,
  getStageIndex,
  getStageStagnationInfo,
  isImageAttachment,
  isOrderLayoutBlocked,
  isPdfAttachment,
} from '../domain/productionRules';
import {
  ETAPAS_PROCESSO,
  STATUS_GERAL_LIST,
  type AlteracaoProducao,
  type EtapaProcesso,
  type LayoutAnexo,
  type PedidoProducao,
  type StatusGeral,
} from '../domain/types';
import { AttachmentPreviewModal } from './AttachmentPreviewModal';
import { PrazoAlert, StatusGeralLabel, StatusLayoutLabel } from './StatusText';

interface OrderDetailDrawerProps {
  order: PedidoProducao | null;
  orderAlteracoes: AlteracaoProducao[];
  todayISO: string;
  nowISO: string;
  onClose: () => void;
  onEditOrder: (orderId: string) => void;
  onOpenRegisterChange: (orderId: string) => void;
  onAdvanceStage: (orderId: string) => void;
  onMoveToStage: (orderId: string, stage: EtapaProcesso) => void;
  onUpdateOrder: (orderId: string, patch: Partial<PedidoProducao>) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenLayouts: () => void;
}

export function OrderDetailDrawer({
  order,
  orderAlteracoes,
  todayISO,
  nowISO,
  onClose,
  onEditOrder,
  onOpenRegisterChange,
  onAdvanceStage,
  onMoveToStage,
  onUpdateOrder,
  onDeleteOrder,
  onOpenLayouts,
}: OrderDetailDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [previewAnexo, setPreviewAnexo] = useState<{ label: string; anexo: LayoutAnexo } | null>(
    null
  );

  useEffect(() => {
    setConfirmDelete(false);
    setPreviewAnexo(null);
  }, [order?.id]);

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewAnexo) {
          setPreviewAnexo(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose, previewAnexo]);

  if (!order) return null;

  const deadline = getDeliveryDeadlineSummary(order, todayISO);
  const stagnation = getStageStagnationInfo(order, nowISO);
  const estimatedDelivery = calculateEstimatedDeliveryDate(
    order.etapaAtual,
    order.pecasPrevistas,
    todayISO
  );
  const currentStageIdx = getStageIndex(order.etapaAtual);
  const blocked = isOrderLayoutBlocked(order);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-order-title"
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="drawer-order-title"
              className="text-xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug"
            >
              {order.cliente}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1">
              <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400">
                {order.codigo}
              </span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <StatusGeralLabel status={order.status} />
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <PrazoAlert summary={deadline} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {order.produto} · {order.tecidoCor}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEditOrder(order.id)}
              aria-label={`Editar pedido ${order.codigo}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 bg-blue-50/60 dark:bg-blue-950/50 hover:bg-blue-100/70 dark:hover:bg-blue-900/60 rounded-md transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Editar pedido
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel de detalhes"
              className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Stagnation > 48h Warning Callout */}
          {stagnation.isStalled && (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-md flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-200">
              <AlertOctagon
                className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">Alerta de etapa parada: {stagnation.label}</p>
                <p className="text-amber-900 dark:text-amber-300">
                  Este pedido está em &ldquo;{order.etapaAtual}&rdquo; desde{' '}
                  {formatDateBR(stagnation.enteredAt)} ({stagnation.hoursInStage}h decorridas).
                </p>
              </div>
            </div>
          )}

          {/* Layout Block Callout */}
          {blocked && (
            <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-md flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 text-xs text-red-900 dark:text-red-200">
                <Lock
                  className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  <strong className="font-semibold">Produção bloqueada por layout.</strong> Aprove o
                  mockup na aba Layouts antes de avançar após &ldquo;Layout enviado para
                  aprovação&rdquo;.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLayouts();
                }}
                className="text-xs font-semibold text-red-700 dark:text-red-300 hover:underline whitespace-nowrap shrink-0"
              >
                Abrir Layouts
              </button>
            </div>
          )}

          {/* Editable Operational Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="det-status"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Status geral
              </label>
              <select
                id="det-status"
                value={order.status}
                onChange={(e) => onUpdateOrder(order.id, { status: e.target.value as StatusGeral })}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
              >
                {STATUS_GERAL_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="det-prazo"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Prazo de entrega
                </label>
                {order.status !== 'Concluído' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateOrder(order.id, {
                        prazoEntrega: estimatedDelivery.estimatedDateISO,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    <Calculator className="w-3 h-3" aria-hidden="true" />
                    Replanejar ({formatDateBR(estimatedDelivery.estimatedDateISO)})
                  </button>
                )}
              </div>
              <input
                id="det-prazo"
                type="date"
                value={order.prazoEntrega}
                onChange={(e) => onUpdateOrder(order.id, { prazoEntrega: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
              />
              {order.status !== 'Concluído' && (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Lead time restante estimado: {estimatedDelivery.totalDays}d
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="det-resp"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Responsável
              </label>
              <input
                id="det-resp"
                type="text"
                value={order.responsavel}
                onChange={(e) => onUpdateOrder(order.id, { responsavel: e.target.value })}
                placeholder="Definir dono do pedido"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="det-pecas"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Peças concluídas (de {order.pecasPrevistas})
              </label>
              <input
                id="det-pecas"
                type="number"
                min={0}
                max={order.pecasPrevistas}
                value={order.pecasConcluidas}
                onChange={(e) => {
                  const val = Math.max(
                    0,
                    Math.min(order.pecasPrevistas, Number(e.target.value) || 0)
                  );
                  onUpdateOrder(order.id, { pecasConcluidas: val });
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Visual Status Summary */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-md space-y-3 text-xs">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-slate-500 dark:text-slate-400">Controle visual</span>
                <p className="font-medium text-slate-900 dark:text-white">
                  {order.layout.etapaVisual} · Versão {order.layout.versao}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <StatusLayoutLabel status={order.layout.statusLayout} bloqueado={blocked} />
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLayouts();
                  }}
                  className="text-blue-700 dark:text-blue-400 font-medium hover:underline whitespace-nowrap"
                >
                  Gerenciar
                </button>
              </div>
            </div>

            {(order.layout.arteAnexo || order.layout.mockupAnexo) && (
              <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700">
                {[
                  { label: 'Arte original', anexo: order.layout.arteAnexo },
                  { label: 'Mockup / prova', anexo: order.layout.mockupAnexo },
                ].map(({ label, anexo }) => {
                  if (!anexo) return null;
                  const isImg = isImageAttachment(anexo);
                  const isPdf = isPdfAttachment(anexo);
                  const ext = getAttachmentExtensionLabel(anexo);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setPreviewAnexo({ label, anexo })}
                      className="flex items-center gap-2 min-w-0 text-left rounded-md p-1 -m-1 hover:bg-slate-200/50 dark:hover:bg-slate-700/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      {isImg ? (
                        <img
                          src={anexo.dataUrl}
                          alt={`${label} — ${anexo.name}`}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded object-cover border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0"
                        />
                      ) : (
                        <span
                          className={`w-11 h-11 rounded border flex flex-col items-center justify-center gap-0.5 shrink-0 ${
                            isPdf
                              ? 'border-red-200 dark:border-red-800/80 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <FileText className="w-4 h-4" aria-hidden="true" />
                          <span className="text-[9px] font-mono font-semibold leading-none">
                            {ext}
                          </span>
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                        <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {anexo.name}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Stage Checklist */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Progresso nas {ETAPAS_PROCESSO.length} etapas ({currentStageIdx + 1}/
                {ETAPAS_PROCESSO.length})
              </h3>
              {order.status !== 'Concluído' && (
                <button
                  type="button"
                  onClick={() => onAdvanceStage(order.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-md"
                >
                  Avançar etapa
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <ol className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-100 dark:divide-slate-800/80">
              {ETAPAS_PROCESSO.map((etapa, idx) => {
                const isDone = idx < currentStageIdx || order.status === 'Concluído';
                const isCurrent = idx === currentStageIdx && order.status !== 'Concluído';

                return (
                  <li
                    key={etapa}
                    className={`px-3.5 py-2 flex items-center justify-between gap-3 text-xs ${
                      isCurrent ? 'bg-blue-50/70 dark:bg-blue-950/40' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono tabular-nums w-5 text-right ${
                          isCurrent
                            ? 'font-bold text-blue-700 dark:text-blue-400'
                            : isDone
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={
                          isCurrent
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : isDone
                              ? 'text-slate-700 dark:text-slate-300'
                              : 'text-slate-400 dark:text-slate-500'
                        }
                      >
                        {etapa}
                      </span>
                    </div>

                    <div className="shrink-0">
                      {isDone ? (
                        <div className="inline-flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Concluída
                          </span>
                          <button
                            type="button"
                            onClick={() => onMoveToStage(order.id, etapa)}
                            className="text-slate-400 dark:text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 font-medium"
                          >
                            Selecionar
                          </button>
                        </div>
                      ) : isCurrent ? (
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          Atual
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onMoveToStage(order.id, etapa)}
                          className="text-slate-400 dark:text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 font-medium"
                        >
                          Mover para cá
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Observations */}
          <div>
            <label
              htmlFor="det-obs"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Observações operacionais
            </label>
            <textarea
              id="det-obs"
              rows={3}
              value={order.observacoes}
              onChange={(e) => onUpdateOrder(order.id, { observacoes: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Art & Layout Alterations Log */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Registro de alterações de arte e layout ({orderAlteracoes.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRegisterChange(order.id);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5" aria-hidden="true" />
                Registrar alteração
              </button>
            </div>
            {orderAlteracoes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nenhuma alteração de arte ou layout registrada para este pedido.
              </p>
            ) : (
              <ul className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {orderAlteracoes.map((alt) => (
                  <li key={alt.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {alt.tipo} ·{' '}
                        <span className="font-mono font-normal text-slate-600 dark:text-slate-400">
                          {alt.versaoAnterior} → {alt.versaoNova}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                        {formatDateBR(alt.criadoEm)}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{alt.descricao}</p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {alt.responsavel} · {alt.origem === 'Automático' ? 'Automático' : 'Manual'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Stage History */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              Histórico de movimentações
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              {[...order.historicoEtapas].reverse().map((h, i) => (
                <li
                  key={`${h.etapa}-${i}`}
                  className="border-b border-slate-100 dark:border-slate-800/80 pb-2 last:border-b-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {h.etapa}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      {formatDateBR(h.enteredAt)}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {h.responsavel}
                    {h.nota ? ` · ${h.nota}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer with Inline Delete Confirmation */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 flex items-center justify-between gap-3">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Excluir pedido
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-700 dark:text-red-400 font-medium">
                Confirmar exclusão?
              </span>
              <button
                type="button"
                onClick={() => {
                  onDeleteOrder(order.id);
                  onClose();
                }}
                className="px-2.5 py-1 bg-red-700 dark:bg-red-600 text-white font-medium rounded hover:bg-red-800 dark:hover:bg-red-500"
              >
                Sim, excluir
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                Cancelar
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            Fechar
          </button>
        </div>
      </div>

      <AttachmentPreviewModal
        title={previewAnexo ? `${order.codigo} · ${previewAnexo.label}` : ''}
        subtitle={order.cliente}
        anexo={previewAnexo?.anexo ?? null}
        onClose={() => setPreviewAnexo(null)}
      />
    </div>
  );
}
