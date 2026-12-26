import { Flag } from '../types/api';

const LEVEL_STYLES: Record<Flag['level'], string> = {
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  Caution: 'bg-amber-50 text-amber-700 border-amber-200',
  Info: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function FlagBadge({ flag }: { flag: Flag }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${LEVEL_STYLES[flag.level]}`}
    >
      <span className="font-semibold">{flag.level}</span>
      <span className="opacity-40">•</span>
      <span>{flag.name}</span>
    </span>
  );
}
