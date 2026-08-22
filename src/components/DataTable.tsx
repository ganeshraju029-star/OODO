import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { IconArrowDown, IconArrowUp, IconSort } from "./Icons";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Omit to make the column unsortable. */
  sortValue?: (row: T) => string | number;
  numeric?: boolean;
  width?: string;
  /** Header text that should only reach screen readers. */
  srHeader?: boolean;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  caption: string;
  initialSort?: { key: string; dir: "asc" | "desc" };
  onRowActivate?: (row: T) => void;
  empty?: ReactNode;
  rowProps?: (row: T) => { className?: string } | undefined;
}

/**
 * Every table in Dayflow is this one: sortable on any column that declares a
 * sort value, and navigable with the arrow keys once a row has focus.
 */
export default function DataTable<T>({
  rows,
  columns,
  rowKey,
  caption,
  initialSort,
  onRowActivate,
  empty,
  rowProps,
}: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort ?? null);
  const [active, setActive] = useState(0);
  const bodyRef = useRef<HTMLTableSectionElement | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.sortValue) return rows;
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = column.sortValue!(a);
      const vb = column.sortValue!(b);
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * factor;
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * factor;
    });
  }, [rows, columns, sort]);

  const toggleSort = (key: string) => {
    setSort((current) =>
      current?.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const focusRow = useCallback((index: number) => {
    const target = bodyRef.current?.querySelectorAll<HTMLTableRowElement>("tr")[index];
    if (!target) return;
    setActive(index);
    target.focus();
  }, []);

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, index: number, row: T) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusRow(Math.min(index + 1, sorted.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        focusRow(Math.max(index - 1, 0));
        break;
      case "Home":
        event.preventDefault();
        focusRow(0);
        break;
      case "End":
        event.preventDefault();
        focusRow(sorted.length - 1);
        break;
      case "Enter":
      case " ":
        if (onRowActivate) {
          event.preventDefault();
          onRowActivate(row);
        }
        break;
      default:
        break;
    }
  };

  if (rows.length === 0 && empty) {
    return <div className="table-wrap">{empty}</div>;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">
          {caption}
          {onRowActivate
            ? " Use the arrow keys to move between rows and Enter to open one."
            : " Use the arrow keys to move between rows."}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const isActive = sort?.key === column.key;
              const ariaSort = isActive
                ? sort!.dir === "asc"
                  ? "ascending"
                  : "descending"
                : column.sortValue
                  ? "none"
                  : undefined;

              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={column.numeric ? "th-num" : undefined}
                  style={column.width ? { width: column.width } : undefined}
                >
                  {column.sortValue ? (
                    <button
                      type="button"
                      className="th-btn"
                      aria-sort-active={isActive || undefined}
                      onClick={() => toggleSort(column.key)}
                    >
                      <span className={column.srHeader ? "sr-only" : undefined}>
                        {column.header}
                      </span>
                      <span className="sort-caret" aria-hidden="true">
                        {isActive ? (
                          sort!.dir === "asc" ? (
                            <IconArrowUp size={13} />
                          ) : (
                            <IconArrowDown size={13} />
                          )
                        ) : (
                          <IconSort size={13} />
                        )}
                      </span>
                    </button>
                  ) : (
                    <span className={`th-plain ${column.srHeader ? "sr-only" : ""}`}>
                      {column.header}
                    </span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {sorted.map((row, index) => {
            const extra = rowProps?.(row);
            return (
              <tr
                key={rowKey(row)}
                tabIndex={index === Math.min(active, sorted.length - 1) ? 0 : -1}
                data-interactive={onRowActivate ? "true" : undefined}
                className={extra?.className}
                onFocus={() => setActive(index)}
                onKeyDown={(event) => onRowKeyDown(event, index, row)}
                onClick={onRowActivate ? () => onRowActivate(row) : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key} className={column.numeric ? "td-num" : undefined}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
