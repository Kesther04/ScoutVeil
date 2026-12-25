import type { ReactElement } from "react";
import { formatDate } from "../../../../shared/utils/formatDate";
import type { DepartmentMix } from "../../types";

type DepartmentBreakdownChartProps = {
  mix: DepartmentMix;
  /** The department the list below is filtered to, or empty. */
  selected: string;
  onSelect: (department: string) => void;
};

/** Open roles per department, each with its own trend. A table rather than a
 *  stacked chart: a dozen departments would need more colours than anyone can
 *  tell apart. */
export default function DepartmentBreakdownChart({
  mix,
  selected,
  onSelect,
}: DepartmentBreakdownChartProps): ReactElement {
  const largest = Math.max(1, ...mix.departments.map(({ open }) => open));
  // One week is a number, not a trend
  const hasTrend = mix.weeks.length > 1;

  return (
    <div className="rounded-xl border border-white/10 bg-white/2 px-2 sm:px-3 py-3">
      <table className="w-full text-sm">
        <caption className="sr-only">Open roles by department</caption>
        <thead>
          <tr className="text-xs text-[#94A3B8] text-left">
            <th scope="col" className="font-normal px-2 pb-2">
              Department
            </th>
            <th scope="col" className="font-normal px-2 pb-2 w-2/5">
              Open roles
            </th>
            {hasTrend && (
              <th scope="col" className="hidden sm:table-cell font-normal px-2 pb-2">
                Last {mix.weeks.length} weeks
              </th>
            )}
            <th scope="col" className="font-normal px-2 pb-2 text-right whitespace-nowrap">
              New in 2 weeks
            </th>
          </tr>
        </thead>
        <tbody>
          {mix.departments.map(({ department, open, openedRecently }) => {
            const isSelected = department === selected;
            return (
              <tr key={department} className={isSelected ? "bg-[#E8A64A]/10" : "hover:bg-white/4"}>
                <th scope="row" className="font-normal text-left px-2 py-1.5 rounded-l-lg">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    title={isSelected ? "Show all departments" : `Show only ${department}`}
                    onClick={() => onSelect(isSelected ? "" : department)}
                    className="text-left text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
                  >
                    {department}
                  </button>
                </th>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2.5 rounded-r bg-[#E8A64A]"
                      style={{ width: `${(open / largest) * 80}%` }}
                    />
                    <span className="tabular-nums text-[#E4E2ED]">{open}</span>
                  </div>
                </td>
                {hasTrend && (
                  <td className="hidden sm:table-cell px-2 py-1.5">
                    <WeeklyTrend department={department} weeks={mix.weeks} />
                  </td>
                )}
                <td className="px-2 py-1.5 text-right tabular-nums rounded-r-lg">
                  {openedRecently > 0 ? (
                    <span className="text-[#E4E2ED]">+{openedRecently}</span>
                  ) : (
                    <span className="text-[#94A3B8]">0</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Scaled to the department's own peak, so growth in a small team shows too. */
function WeeklyTrend({
  department,
  weeks,
}: {
  department: string;
  weeks: DepartmentMix["weeks"];
}): ReactElement {
  const values = weeks.map(({ weekEnding, counts }) => ({
    weekEnding,
    open: counts[department] ?? 0,
  }));
  const peak = Math.max(1, ...values.map(({ open }) => open));
  const first = values[0];
  const last = values[values.length - 1];

  return (
    <div
      role="img"
      aria-label={`${department}: from ${first.open} to ${last.open} open roles over ${weeks.length} weeks`}
      className="flex items-end gap-0.5 h-6"
    >
      {values.map(({ weekEnding, open }) => (
        <div key={weekEnding} className="group relative flex items-end h-full w-2.5">
          <div
            className="w-full rounded-t-sm bg-[#94A3B8]/60 group-hover:bg-[#E4E2ED]"
            style={{ height: open === 0 ? 1 : `${(open / peak) * 100}%` }}
          />
          <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#12141D] px-2 py-1 text-xs text-[#E4E2ED] group-hover:block">
            {open} open, {formatDate(weekEnding)}
          </span>
        </div>
      ))}
    </div>
  );
}
