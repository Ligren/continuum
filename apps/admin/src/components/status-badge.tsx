import {
  getStatusLabel,
  getStatusColor,
  type RmaStatus,
} from "@continuum/shared";

export function StatusBadge({ status }: { status: RmaStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${getStatusColor(status)}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}
