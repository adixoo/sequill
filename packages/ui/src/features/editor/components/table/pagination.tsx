import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
} from "@sequill/ui/components/atoms/icons.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@sequill/ui/components/atoms/select.tsx";
import { PAGE_SIZES } from "@sequill/ui/constants/index.ts";
import { formatCount } from "@sequill/ui/utils/data/format.ts";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange(page: number): void;
  onPageSizeChange(size: number): void;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  const goTo = (label: string, Icon: typeof ChevronFirst, target: number, disabled: boolean) => (
    <Button
      variant="ghost"
      size="icon-sm"
      disabled={disabled}
      onClick={() => onPageChange(target)}
      aria-label={label}
    >
      <Icon />
    </Button>
  );
  return (
    <nav aria-label="Pages" className="flex items-center gap-1">
      <span className="q-num mr-2 text-xs text-ink-muted max-sm:hidden">
        {formatCount(from)}–{formatCount(to)} of {formatCount(total)}
      </span>
      {goTo("First page", ChevronFirst, 0, page === 0)}
      {goTo("Previous page", ChevronLeft, page - 1, page === 0)}
      <span className="q-num px-1 text-xs text-ink-soft">
        {page + 1}/{pages}
      </span>
      {goTo("Next page", ChevronRight, page + 1, page >= pages - 1)}
      {goTo("Last page", ChevronLast, pages - 1, page >= pages - 1)}
      <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
        <SelectTrigger
          size="sm"
          className="q-num ml-1 w-auto gap-1 text-xs"
          aria-label="Rows per page"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {PAGE_SIZES.map((s) => (
            <SelectItem key={s} value={String(s)}>
              {s} / page
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </nav>
  );
}
