import { Calculator, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  calculateEstimatedDeliveryDate,
  formatDateBR,
  getTodayISO,
  validateOrderInput,
} from '../domain/productionRules';
import {
  ETAPAS_PROCESSO,
  STATUS_GERAL_LIST,
  type EtapaProcesso,
  type LayoutAnexo,
  type OrderFormInput,
  type PedidoProducao,
  type StatusGeral,
  type StatusLayout,
} from '../domain/types';
import { AttachmentPreviewModal } from './AttachmentPreviewModal';
import { LayoutImageSlot } from './LayoutImageSlot';

interface OrderFormModalProps {
  isOpen: boolean;
  nextOrderCode: string;
  editingOrder?: PedidoProducao | null;
  onClose: () => void;
  onSubmit: (input: OrderFormInput) => void;
}

function createEmptyForm(nextCode: string): OrderFormInput {
  const defaultDeadline = new Date();
  defaultDeadline.setDate(defaultDeadline.getDate() + 10);

  return {
    codigo: nextCode,
    cliente: '',
    produto: '',
    tecidoCor: '',
    responsavel: '',
    status: 'Não iniciado',
    etapaAtual: 'Pedido recebido',
    pecasPrevistas: 0,
    pecasConcluidas: 0,
    prazoEntrega: getTodayISO(defaultDeadline),
    observacoes: '',
    linkArteOriginal: '',
    linkMockup: '',
    arteAnexo: null,
    mockupAnexo: null,
    statusLayout: 'Pendente',
    bloqueiaProducao: true,
    divergenciaVisual: false,
  };
}

function createFormFromOrder(order: PedidoProducao): OrderFormInput {
  return {
    codigo: order.codigo,
    cliente: order.cliente,
    produto: order.produto,
    tecidoCor: order.tecidoCor,
    responsavel: order.responsavel,
    status: order.status,
    etapaAtual: order.etapaAtual,
    pecasPrevistas: order.pecasPrevistas,
    pecasConcluidas: order.pecasConcluidas,
    prazoEntrega: order.prazoEntrega,
    observacoes: order.observacoes,
    linkArteOriginal: order.layout.linkArteOriginal,
    linkMockup: order.layout.linkMockup,
    arteAnexo: order.layout.arteAnexo ?? null,
    mockupAnexo: order.layout.mockupAnexo ?? null,
    statusLayout: order.layout.statusLayout,
    bloqueiaProducao: order.layout.bloqueiaProducao,
    divergenciaVisual: order.layout.divergenciaVisual,
  };
}

export function OrderFormModal({
  isOpen,
  nextOrderCode,
  editingOrder = null,
  onClose,
  onSubmit,
}: OrderFormModalProps) {
  const isEditing = Boolean(editingOrder);
  const [form, setForm] = useState<OrderFormInput>(() =>
    editingOrder ? createFormFromOrder(editingOrder) : createEmptyForm(nextOrderCode)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewAnexo, setPreviewAnexo] = useState<{ label: string; anexo: LayoutAnexo } | null>(
    null
  );

  const estimatedDelivery = useMemo(
    () =>
      calculateEstimatedDeliveryDate(
        form.etapaAtual,
        form.pecasPrevistas,
        getTodayISO()
      ),
    [form.etapaAtual, form.pecasPrevistas]
  );

  useEffect(() => {
    if (isOpen) {
      setForm(editingOrder ? createFormFromOrder(editingOrder) : createEmptyForm(nextOrderCode));
      setErrors({});
      setPreviewAnexo(null);
    }
  }, [isOpen, nextOrderCode, editingOrder]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (previewAnexo) {
          setPreviewAnexo(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose, previewAnexo]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validateOrderInput(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onSubmit(form);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-new-order-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="modal-new-order-title" className="text-base font-semibold text-slate-900">
            {isEditing
              ? `Editar Pedido · ${editingOrder?.codigo}`
              : 'Cadastrar Novo Pedido de Produção'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEditing ? 'Fechar edição de pedido' : 'Fechar formulário de novo pedido'}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ord-codigo" className="block text-xs font-medium text-slate-700 mb-1">
                Código *
              </label>
              <input
                id="ord-codigo"
                type="text"
                value={form.codigo}
                onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.codigo && <p className="mt-1 text-xs text-red-700">{errors.codigo}</p>}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ord-cliente" className="block text-xs font-medium text-slate-700 mb-1">
                Cliente *
              </label>
              <input
                id="ord-cliente"
                type="text"
                value={form.cliente}
                onChange={(e) => setForm({ ...form, cliente: e.target.value })}
                placeholder="Ex.: Indústria Têxtil Paulista"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.cliente && <p className="mt-1 text-xs text-red-700">{errors.cliente}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ord-produto" className="block text-xs font-medium text-slate-700 mb-1">
                Produto / Peça *
              </label>
              <input
                id="ord-produto"
                type="text"
                value={form.produto}
                onChange={(e) => setForm({ ...form, produto: e.target.value })}
                placeholder="Ex.: Camisa Polo Piquet Bordada"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.produto && <p className="mt-1 text-xs text-red-700">{errors.produto}</p>}
            </div>

            <div>
              <label htmlFor="ord-tecido" className="block text-xs font-medium text-slate-700 mb-1">
                Tecido e cor
              </label>
              <input
                id="ord-tecido"
                type="text"
                value={form.tecidoCor}
                onChange={(e) => setForm({ ...form, tecidoCor: e.target.value })}
                placeholder="Ex.: Malha PV · Preto"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className={`grid grid-cols-1 gap-4 ${isEditing ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
            <div>
              <label htmlFor="ord-previstas" className="block text-xs font-medium text-slate-700 mb-1">
                Peças previstas *
              </label>
              <input
                id="ord-previstas"
                type="number"
                min={1}
                value={form.pecasPrevistas || ''}
                onChange={(e) => {
                  const nextPrev = Number(e.target.value) || 0;
                  setForm((prev) => ({
                    ...prev,
                    pecasPrevistas: nextPrev,
                    pecasConcluidas:
                      nextPrev > 0 ? Math.min(prev.pecasConcluidas, nextPrev) : prev.pecasConcluidas,
                  }));
                }}
                placeholder="200"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.pecasPrevistas && (
                <p className="mt-1 text-xs text-red-700">{errors.pecasPrevistas}</p>
              )}
            </div>

            {isEditing && (
              <div>
                <label htmlFor="ord-concluidas" className="block text-xs font-medium text-slate-700 mb-1">
                  Peças concluídas
                </label>
                <input
                  id="ord-concluidas"
                  type="number"
                  min={0}
                  max={form.pecasPrevistas || undefined}
                  value={form.pecasConcluidas}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      pecasConcluidas: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {errors.pecasConcluidas && (
                  <p className="mt-1 text-xs text-red-700">{errors.pecasConcluidas}</p>
                )}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="ord-prazo" className="block text-xs font-medium text-slate-700">
                  Prazo de entrega *
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      prazoEntrega: estimatedDelivery.estimatedDateISO,
                    }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  <Calculator className="w-3 h-3" aria-hidden="true" />
                  Calcular prazo
                </button>
              </div>
              <input
                id="ord-prazo"
                type="date"
                value={form.prazoEntrega}
                onChange={(e) => setForm({ ...form, prazoEntrega: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                Sugestão: {formatDateBR(estimatedDelivery.estimatedDateISO)} ({estimatedDelivery.totalDays}d)
              </p>
              {errors.prazoEntrega && (
                <p className="mt-1 text-xs text-red-700">{errors.prazoEntrega}</p>
              )}
            </div>

            <div>
              <label htmlFor="ord-resp" className="block text-xs font-medium text-slate-700 mb-1">
                Responsável
              </label>
              <input
                id="ord-resp"
                type="text"
                value={form.responsavel}
                onChange={(e) => setForm({ ...form, responsavel: e.target.value })}
                placeholder="Nome do responsável"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ord-etapa" className="block text-xs font-medium text-slate-700 mb-1">
                {isEditing
                  ? `Etapa atual (${ETAPAS_PROCESSO.length} etapas)`
                  : `Etapa inicial (${ETAPAS_PROCESSO.length} etapas)`}
              </label>
              <select
                id="ord-etapa"
                value={form.etapaAtual}
                onChange={(e) => setForm({ ...form, etapaAtual: e.target.value as EtapaProcesso })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ETAPAS_PROCESSO.map((et, idx) => (
                  <option key={et} value={et}>
                    {String(idx + 1).padStart(2, '0')}. {et}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ord-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status geral
              </label>
              <select
                id="ord-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StatusGeral })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {STATUS_GERAL_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Visual & Layout fields */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-700">Controle visual e layout</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Anexe imagens ou documentos (PDF, DOC, XLS) direto do celular ou computador, ou informe um link externo opcional.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <LayoutImageSlot
                  id="new-ord-arte-file"
                  label="Arte original (imagem ou PDF)"
                  emptyHint="PNG, JPG, SVG ou PDF"
                  compact
                  attachment={form.arteAnexo}
                  onAttach={(anexo) => setForm((prev) => ({ ...prev, arteAnexo: anexo }))}
                  onRemoveAttachment={() => setForm((prev) => ({ ...prev, arteAnexo: null }))}
                  onPreview={(anexo) => setPreviewAnexo({ label: 'Arte original', anexo })}
                />
                <div>
                  <label htmlFor="ord-arte" className="sr-only">
                    Link opcional da arte original
                  </label>
                  <input
                    id="ord-arte"
                    type="text"
                    value={form.linkArteOriginal}
                    onChange={(e) => setForm({ ...form, linkArteOriginal: e.target.value })}
                    placeholder="Ou cole um link externo da arte (opcional)"
                    className="w-full px-3 py-2 text-xs leading-normal bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <LayoutImageSlot
                  id="new-ord-mockup-file"
                  label="Mockup / layout (imagem ou PDF)"
                  emptyHint="Foto, prova ou PDF"
                  compact
                  attachment={form.mockupAnexo}
                  onAttach={(anexo) => setForm((prev) => ({ ...prev, mockupAnexo: anexo }))}
                  onRemoveAttachment={() => setForm((prev) => ({ ...prev, mockupAnexo: null }))}
                  onPreview={(anexo) => setPreviewAnexo({ label: 'Mockup / layout', anexo })}
                />
                <div>
                  <label htmlFor="ord-mockup" className="sr-only">
                    Link opcional do mockup ou layout
                  </label>
                  <input
                    id="ord-mockup"
                    type="text"
                    value={form.linkMockup}
                    onChange={(e) => setForm({ ...form, linkMockup: e.target.value })}
                    placeholder="Ou cole um link externo do mockup (opcional)"
                    className="w-full px-3 py-2 text-xs leading-normal bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div>
                <label htmlFor="ord-lay-status" className="block text-xs font-medium text-slate-600 mb-1">
                  Status do layout
                </label>
                <select
                  id="ord-lay-status"
                  value={form.statusLayout}
                  onChange={(e) =>
                    setForm({ ...form, statusLayout: e.target.value as StatusLayout })
                  }
                  className="px-3 py-2 text-xs leading-normal bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Pendente">Pendente</option>
                  <option value="Em elaboração">Em elaboração</option>
                  <option value="Aprovado">Aprovado</option>
                  <option value="Ajuste solicitado">Ajuste solicitado</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 mt-4">
                <input
                  type="checkbox"
                  checked={form.bloqueiaProducao}
                  onChange={(e) => setForm({ ...form, bloqueiaProducao: e.target.checked })}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Bloqueia produção até aprovação do layout
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="ord-obs" className="block text-xs font-medium text-slate-700 mb-1">
              Observações operacionais
            </label>
            <textarea
              id="ord-obs"
              rows={2}
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
              placeholder="Detalhes de grade, personalização ou prazo acordado..."
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              {isEditing ? 'Salvar Alterações' : 'Salvar Pedido'}
            </button>
          </div>
        </form>
      </div>

      <AttachmentPreviewModal
        title={previewAnexo?.label ?? ''}
        anexo={previewAnexo?.anexo ?? null}
        onClose={() => setPreviewAnexo(null)}
      />
    </div>
  );
}
