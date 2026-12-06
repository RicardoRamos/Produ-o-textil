import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  GitBranch,
  History,
  LayoutDashboard,
  Menu,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ChangesView } from './components/ChangesView';
import { DashboardView } from './components/DashboardView';
import { LayoutsView } from './components/LayoutsView';
import { OrderDetailDrawer } from './components/OrderDetailDrawer';
import { OrderFormModal } from './components/OrderFormModal';
import { OrdersView } from './components/OrdersView';
import { PipelineView } from './components/PipelineView';
import { ReworksView } from './components/ReworksView';
import { exportOrdersToCsv } from './domain/productionRules';
import { ETAPAS_PROCESSO, type AppTab, type EtapaProcesso } from './domain/types';
import { useProductionStore } from './state/useProductionStore';

const NAV_ITEMS: { id: AppTab; label: string; breadcrumb: string; icon: typeof LayoutDashboard }[] = [
  {
    id: 'painel',
    label: 'Painel em Tempo Real',
    breadcrumb: 'Painel em Tempo Real',
    icon: LayoutDashboard,
  },
  {
    id: 'pedidos',
    label: 'Pedidos',
    breadcrumb: 'Carteira de Pedidos',
    icon: ClipboardList,
  },
  {
    id: 'esteira',
    label: `Esteira ${ETAPAS_PROCESSO.length} Etapas`,
    breadcrumb: `Esteira de ${ETAPAS_PROCESSO.length} Etapas`,
    icon: GitBranch,
  },
  {
    id: 'layouts',
    label: 'Layouts & Visual',
    breadcrumb: 'Controle Visual de Layouts',
    icon: Eye,
  },
  {
    id: 'alteracoes',
    label: 'Registro de Alterações',
    breadcrumb: 'Acompanhamento de Alterações',
    icon: History,
  },
  {
    id: 'retrabalhos',
    label: 'Retrabalhos & QC',
    breadcrumb: 'Retrabalhos e Qualidade',
    icon: RefreshCw,
  },
];

export default function App() {
  const store = useProductionStore();

  const [activeTab, setActiveTab] = useState<AppTab>('painel');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [ordersFilterPreset, setOrdersFilterPreset] = useState<string | null>(null);
  const [layoutsFilterPreset, setLayoutsFilterPreset] = useState<string | null>(null);
  const [changeOrderPreselectId, setChangeOrderPreselectId] = useState<string | null>(null);
  const [highlightedStage, setHighlightedStage] = useState<EtapaProcesso | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const selectedOrder = useMemo(
    () => store.orders.find((o) => o.id === selectedOrderId) ?? null,
    [store.orders, selectedOrderId]
  );

  const selectedOrderAlteracoes = useMemo(
    () =>
      selectedOrderId
        ? store.alteracoes.filter((a) => a.pedidoId === selectedOrderId)
        : [],
    [store.alteracoes, selectedOrderId]
  );

  const editingOrder = useMemo(
    () => store.orders.find((o) => o.id === editingOrderId) ?? null,
    [store.orders, editingOrderId]
  );

  const openNewOrderModal = () => {
    setEditingOrderId(null);
    setNewOrderModalOpen(true);
  };

  const openEditOrderModal = (orderId: string) => {
    setEditingOrderId(orderId);
    setNewOrderModalOpen(true);
  };

  const openRegisterChangeForOrder = (orderId: string) => {
    setChangeOrderPreselectId(orderId);
    setActiveTab('alteracoes');
  };

  const closeOrderFormModal = () => {
    setNewOrderModalOpen(false);
    setEditingOrderId(null);
  };

  const nextOrderCode = useMemo(() => {
    const numbers = store.orders
      .map((o) => {
        const match = o.codigo.match(/(\d+)$/);
        return match ? Number(match[1]) : 0;
      })
      .filter((n) => Number.isFinite(n));
    const maxNum = numbers.length > 0 ? Math.max(...numbers) : 17;
    return `PED-2026-${String(maxNum + 1).padStart(3, '0')}`;
  }, [store.orders]);

  const handleDrillDown = (tab: AppTab, preset: string) => {
    if (tab === 'pedidos') {
      setOrdersFilterPreset(preset);
      setLayoutsFilterPreset(null);
    } else if (tab === 'layouts') {
      setLayoutsFilterPreset(preset);
      setOrdersFilterPreset(null);
    }
    setActiveTab(tab);
  };

  const handleSelectStageFromDashboard = (stage: string) => {
    setHighlightedStage(stage as EtapaProcesso);
    setActiveTab('esteira');
  };

  const handleExportCsv = () => {
    const csv = exportOrdersToCsv(store.orders, store.todayISO, store.alteracoes);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `producao-textil-${store.todayISO}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const currentNavItem = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 shrink-0">
        <a
          href="#painel"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('painel');
            setMobileNavOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Trama
        </a>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Fechar menu de navegação"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          let countLabel: number | null = null;
          if (item.id === 'pedidos') countLabel = store.metrics.pedidosAbertos;
          if (item.id === 'layouts') countLabel = store.metrics.layoutsPendentes;
          if (item.id === 'alteracoes') countLabel = store.metrics.alteracoesRegistradas;
          if (item.id === 'retrabalhos') countLabel = store.metrics.retrabalhosAbertos;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'esteira') {
                  setHighlightedStage(null);
                }
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-md text-left ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {countLabel !== null && countLabel > 0 && (
                <span
                  className={`font-mono tabular-nums text-xs ${
                    isActive ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {countLabel}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Utility actions at bottom */}
      <div className="p-4 border-t border-slate-200 space-y-2 shrink-0">
        <button
          type="button"
          onClick={handleExportCsv}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Exportar CSV
        </button>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Restaurar base inicial
          </button>
        ) : (
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
            <p className="text-slate-700 font-medium">Restaurar dados da planilha?</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  store.resetToSeed();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1 bg-slate-900 text-white rounded font-medium hover:bg-slate-800"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 text-slate-600 hover:text-slate-900"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-white border-r border-slate-200 h-full z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary CTA on right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Abrir menu de navegação"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <nav aria-label="Localização" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                Produção Têxtil
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {currentNavItem.breadcrumb}
              </span>
            </nav>
          </div>

          <button
            type="button"
            onClick={openNewOrderModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Novo Pedido
          </button>
        </header>

        {/* Action Feedback Banner */}
        {store.notice && (
          <div
            role="status"
            aria-live="polite"
            className={`px-4 sm:px-6 lg:px-8 py-2.5 border-b text-xs flex items-center justify-between gap-4 ${
              store.notice.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : store.notice.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {store.notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
              )}
              <span className="font-medium">{store.notice.message}</span>
            </div>
            <button
              type="button"
              onClick={store.dismissNotice}
              aria-label="Fechar aviso"
              className="p-1 hover:opacity-75 shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'painel' && (
            <DashboardView
              metrics={store.metrics}
              lastUpdatedAt={store.lastUpdatedAt}
              onDrillDown={handleDrillDown}
              onSelectStage={handleSelectStageFromDashboard}
            />
          )}

          {activeTab === 'pedidos' && (
            <OrdersView
              orders={store.orders}
              todayISO={store.todayISO}
              nowISO={store.nowISO}
              initialFilterPreset={ordersFilterPreset}
              onClearPreset={() => setOrdersFilterPreset(null)}
              onSelectOrder={setSelectedOrderId}
              onEditOrder={openEditOrderModal}
              onAdvanceStage={(id) => {
                store.advanceStage(id);
              }}
              onOpenNewOrder={openNewOrderModal}
            />
          )}

          {activeTab === 'esteira' && (
            <PipelineView
              orders={store.orders}
              todayISO={store.todayISO}
              nowISO={store.nowISO}
              highlightedStage={highlightedStage}
              onClearHighlight={() => setHighlightedStage(null)}
              onSelectOrder={setSelectedOrderId}
              onEditOrder={openEditOrderModal}
              onAdvanceStage={(id) => {
                store.advanceStage(id);
              }}
              onMoveToStage={(id, stage) => {
                store.moveToStage(id, stage);
              }}
            />
          )}

          {activeTab === 'layouts' && (
            <LayoutsView
              orders={store.orders}
              alteracoes={store.alteracoes}
              initialFilter={layoutsFilterPreset}
              onClearFilter={() => setLayoutsFilterPreset(null)}
              onUpdateLayout={store.updateLayout}
              onSelectOrder={setSelectedOrderId}
              onOpenRegisterChange={openRegisterChangeForOrder}
            />
          )}

          {activeTab === 'alteracoes' && (
            <ChangesView
              orders={store.orders}
              alteracoes={store.alteracoes}
              preselectedOrderId={changeOrderPreselectId}
              onClearPreselectedOrder={() => setChangeOrderPreselectId(null)}
              onRegisterChange={store.registerLayoutChange}
              onSelectOrder={setSelectedOrderId}
            />
          )}

          {activeTab === 'retrabalhos' && (
            <ReworksView
              orders={store.orders}
              reworks={store.reworks}
              aprovacaoMedia={store.metrics.aprovacaoMedia}
              onCreateRework={store.createRework}
              onResolveRework={store.resolveRework}
              onUpdateQcRate={(orderId, rate) =>
                store.updateOrder(orderId, { taxaAprovacaoQc: rate })
              }
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <OrderDetailDrawer
        order={selectedOrder}
        orderAlteracoes={selectedOrderAlteracoes}
        todayISO={store.todayISO}
        nowISO={store.nowISO}
        onClose={() => setSelectedOrderId(null)}
        onEditOrder={openEditOrderModal}
        onOpenRegisterChange={openRegisterChangeForOrder}
        onAdvanceStage={(id) => {
          store.advanceStage(id);
        }}
        onMoveToStage={(id, stage) => {
          store.moveToStage(id, stage);
        }}
        onUpdateOrder={store.updateOrder}
        onDeleteOrder={store.deleteOrder}
        onOpenLayouts={() => setActiveTab('layouts')}
      />

      <OrderFormModal
        isOpen={newOrderModalOpen}
        nextOrderCode={nextOrderCode}
        editingOrder={editingOrder}
        onClose={closeOrderFormModal}
        onSubmit={(input) => {
          if (editingOrder) {
            store.editOrder(editingOrder.id, input);
          } else {
            store.createOrder(input);
          }
        }}
      />
    </div>
  );
}
