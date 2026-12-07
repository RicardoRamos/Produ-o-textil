import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  PauseCircle,
  RefreshCw,
} from 'lucide-react';
import type {
  DeliveryDeadlineSummary,
  RiscoPrazo,
  StageStagnationInfo,
  StatusGeral,
  StatusLayout,
} from '../domain/types';

export function StatusGeralLabel({ status }: { status: StatusGeral }) {
  switch (status) {
    case 'Concluído':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {status}
        </span>
      );
    case 'Em andamento':
      return (
        <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
          {status}
        </span>
      );
    case 'Aguardando aprovação':
    case 'Aguardando material':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {status}
        </span>
      );
    case 'Em retrabalho':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
          <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {status}
        </span>
      );
    case 'Atrasado':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {status}
        </span>
      );
    case 'Parado':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
          <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {status}
        </span>
      );
    default:
      return (
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {status}
        </span>
      );
  }
}

export function RiscoLabel({ risco }: { risco: RiscoPrazo }) {
  if (risco === 'Atrasado') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Atrasado
      </span>
    );
  }
  if (risco === 'Risco') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Risco (≤ 2d)
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
      No prazo
    </span>
  );
}

export function PrazoAlert({ summary }: { summary: DeliveryDeadlineSummary }) {
  if (summary.isOverdue) {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap"
        title={`Alerta de prazo: ${summary.label}`}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {summary.label}
      </span>
    );
  }
  if (summary.risco === 'Risco') {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap"
        title={`Prazo próximo: ${summary.label}`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {summary.label}
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
      {summary.label}
    </span>
  );
}

export function StagnationAlert({
  info,
  showNormalDuration = true,
}: {
  info: StageStagnationInfo;
  showNormalDuration?: boolean;
}) {
  if (info.isStalled) {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap"
        title={`Pedido parado na mesma etapa há ${info.hoursInStage} horas (limite: 48h)`}
      >
        <AlertOctagon
          className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-400"
          aria-hidden="true"
        />
        {info.label}
      </span>
    );
  }
  if (!showNormalDuration) return null;
  return (
    <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 whitespace-nowrap">
      {info.label}
    </span>
  );
}

export function StatusLayoutLabel({
  status,
  bloqueado,
}: {
  status: StatusLayout;
  bloqueado?: boolean;
}) {
  if (status === 'Aprovado') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Aprovado
      </span>
    );
  }
  if (status === 'Ajuste solicitado') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Ajuste solicitado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
      {bloqueado ? (
        <Lock className="w-3.5 h-3.5 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
      ) : (
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      {status}
    </span>
  );
}
