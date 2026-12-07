import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { commands, events, type WordStats } from "@/bindings";

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex-1 min-w-0 px-4 py-3">
    <div className="text-xs text-ink-3 truncate">{label}</div>
    <div className="text-lg font-semibold tabular-nums">{value}</div>
  </div>
);

/** Dictation word totals and average speed, kept even after history is cleaned up. */
export const WordStatsBar: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [stats, setStats] = useState<WordStats | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await commands.getWordStats();
      if (result.status === "ok") setStats(result.data);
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

  const format = new Intl.NumberFormat(i18n.language);
  const wpm =
    stats.average_wpm === null
      ? "–"
      : format.format(Math.round(stats.average_wpm));

  return (
    <div className="bg-background border border-line rounded-lg flex divide-x divide-line">
      <Stat
        label={t("settings.history.stats.words")}
        value={format.format(stats.total_words)}
      />
      <Stat
        label={t("settings.history.stats.today")}
        value={format.format(stats.today_words)}
      />
      <Stat
        label={t("settings.history.stats.week")}
        value={format.format(stats.week_words)}
      />
      <Stat label={t("settings.history.stats.wpm")} value={wpm} />
    </div>
  );
};
