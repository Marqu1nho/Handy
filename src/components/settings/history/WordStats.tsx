import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { commands, events, type DailyWords, type WordStats } from "@/bindings";

const HEATMAP_WEEKS = 53;
const DAY_MS = 24 * 60 * 60 * 1000;

const Stat: React.FC<{ label: string; value: string; title?: string }> = ({
  label,
  value,
  title,
}) => (
  <div className="bg-background min-w-0 px-4 py-3" title={title}>
    <div className="text-xs text-ink-3 truncate">{label}</div>
    <div className="text-lg font-semibold tabular-nums truncate">{value}</div>
  </div>
);

/** Local `YYYY-MM-DD`, matching the backend's day buckets. */
const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** A cell's fill: none, then four steps relative to the busiest day. */
const cellColor = (words: number, max: number) => {
  if (words <= 0 || max <= 0) return "var(--color-line)";
  const level = Math.min(4, Math.ceil((words / max) * 4));
  return `color-mix(in srgb, var(--color-logo-primary) ${level * 25}%, var(--color-line))`;
};

const Heatmap: React.FC<{ days: DailyWords[] }> = ({ days }) => {
  const { t, i18n } = useTranslation();
  // Start scrolled to the newest weeks when the year doesn't fit.
  const scrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  const words = new Map(days.map((d) => [d.date, d.words]));
  const max = Math.max(0, ...days.map((d) => d.words));
  const number = new Intl.NumberFormat(i18n.language);
  const dateFormat = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
  });
  const monthFormat = new Intl.DateTimeFormat(i18n.language, {
    month: "short",
  });

  // Columns are weeks starting on Sunday; the last one holds today.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(
    today.getTime() - ((HEATMAP_WEEKS - 1) * 7 + today.getDay()) * DAY_MS,
  );
  const weeks: Date[][] = [];
  for (let w = 0; w < HEATMAP_WEEKS; w++) {
    const week: Date[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      week.push(date);
    }
    weeks.push(week);
  }

  return (
    <div ref={scrollRef} className="px-4 py-3 overflow-x-auto">
      <div className="text-xs text-ink-3 mb-2">
        {t("settings.history.stats.heatmap")}
      </div>
      <div className="flex gap-[2px] w-max">
        {weeks.map((week, w) => {
          const first = week[0];
          const newMonth =
            w === 0 || first.getMonth() !== weeks[w - 1][0].getMonth();
          return (
            <div key={w} className="flex flex-col gap-[2px]">
              <div className="h-3 text-[9px] leading-3 text-ink-3 whitespace-nowrap w-[10px] overflow-visible">
                {newMonth && w < HEATMAP_WEEKS - 2
                  ? monthFormat.format(first)
                  : ""}
              </div>
              {week.map((date) => {
                const future = date > today;
                const count = words.get(dayKey(date)) ?? 0;
                return (
                  <div
                    key={date.getTime()}
                    className="w-[10px] h-[10px] rounded-[2px]"
                    style={{
                      background: future
                        ? "transparent"
                        : cellColor(count, max),
                    }}
                    title={
                      future
                        ? undefined
                        : t("settings.history.stats.dayWords", {
                            words: number.format(count),
                            date: dateFormat.format(date),
                          })
                    }
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Dictation totals, speed, streak and a yearly heatmap; kept after history cleanup. */
export const WordStatsBar: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [stats, setStats] = useState<WordStats | null>(null);
  const [days, setDays] = useState<DailyWords[]>([]);

  const load = useCallback(async () => {
    try {
      const [statsResult, daysResult] = await Promise.all([
        commands.getWordStats(),
        commands.getDailyWords(HEATMAP_WEEKS * 7),
      ]);
      if (statsResult.status === "ok") setStats(statsResult.data);
      if (daysResult.status === "ok") setDays(daysResult.data);
    } catch (error) {
      console.error("Failed to load word stats:", error);
    }
  }, []);

  useEffect(() => {
    load();
    const unlisten = events.historyUpdatePayload.listen((event) => {
      const { action } = event.payload;
      if (action === "added" || action === "updated") load();
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [load]);

  if (!stats) return null;

  const number = new Intl.NumberFormat(i18n.language);
  const wpm =
    stats.average_wpm === null
      ? "–"
      : number.format(Math.round(stats.average_wpm));
  const saved =
    stats.time_saved_minutes >= 60
      ? new Intl.NumberFormat(i18n.language, {
          style: "unit",
          unit: "hour",
          unitDisplay: "short",
          maximumFractionDigits: 1,
        }).format(stats.time_saved_minutes / 60)
      : new Intl.NumberFormat(i18n.language, {
          style: "unit",
          unit: "minute",
          unitDisplay: "short",
          maximumFractionDigits: 0,
        }).format(stats.time_saved_minutes);

  return (
    <div className="bg-background border border-line rounded-lg overflow-hidden">
      <div className="grid grid-cols-3 md:grid-cols-6 gap-px bg-line border-b border-line">
        <Stat
          label={t("settings.history.stats.words")}
          value={number.format(stats.total_words)}
        />
        <Stat
          label={t("settings.history.stats.today")}
          value={number.format(stats.today_words)}
        />
        <Stat
          label={t("settings.history.stats.week")}
          value={number.format(stats.week_words)}
        />
        <Stat label={t("settings.history.stats.wpm")} value={wpm} />
        <Stat label={t("settings.history.stats.timeSaved")} value={saved} />
        <Stat
          label={t("settings.history.stats.streak")}
          value={number.format(stats.current_streak_days)}
          title={t("settings.history.stats.bestStreak", {
            days: number.format(stats.longest_streak_days),
          })}
        />
      </div>
      <Heatmap days={days} />
    </div>
  );
};
