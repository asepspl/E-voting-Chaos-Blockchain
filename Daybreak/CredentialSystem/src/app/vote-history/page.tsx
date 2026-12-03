"use client";

import { useMemo, useEffect, useState } from "react";
import SidebarLayout, { useLayoutTheme } from "@/components/SidebarLayout";
import { Activity, ExternalLink, Copy, CheckCircle2 } from "lucide-react";

interface FormattedLog {
  txHash: string;
  blockNumber: number;
  tpsId: number;
  voterLeaf: string;
  timestamp: number;
}

export default function VoteHistoryPage() {
  return (
    <SidebarLayout title="Transaction Log Audit">
      <VoteHistoryInner />
    </SidebarLayout>
  );
}

function VoteHistoryInner() {
  const [copied, setCopied] = useState<string | null>(null);
  const [logs, setLogs] = useState<FormattedLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { t, theme } = useLayoutTheme();

  useEffect(() => {
    let isMounted = true;
    const fetchLogs = async () => {
      setIsLoading(true);
      try {
        const res = await fetch('/api/vote/history');
        const json = await res.json();

        if (!isMounted) return;
        if (!json.success) throw new Error(json.message);

        setLogs(json.data || []);
        setError(null);
      } catch (err: any) {
        console.error("API history fetch err:", err);
        if (isMounted) setError(t.failedFetchHistory);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchLogs();
    return () => { isMounted = false; };
  }, [t.failedFetchHistory]);

  const formattedLogs = logs;

  const handleCopy = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopied(txt);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="max-w-[98%] mx-auto px-4 text-slate-900">

      {}
      <div className="bg-white border border-slate-200 rounded-[32px] shadow-xl overflow-hidden mt-8">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-slate-500 font-medium animate-pulse">{t.fetchingBlockchain}</p>
          </div>
        ) : error ? (
          <div className="py-20 text-center">
            <p className="text-red-500 font-medium">{t.failedRpc}</p>
            <p className="text-xs text-slate-400 mt-2">{(error as any).message || error}</p>
          </div>
        ) : formattedLogs.length === 0 ? (
          <div className="py-24 text-center text-slate-400">
            <Activity size={48} strokeWidth={1} className="mx-auto mb-4 opacity-30" />
            <p className="font-medium">{t.noTxRecorded}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/80 border-b">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">{t.txNo}</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">{t.dateTime}</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">TPS ID</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">{t.uniqueCode}</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">{t.voterHash}</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">{t.txHash}</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">{t.action}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {formattedLogs.map((log, idx) => {
                  const tpsId = log.tpsId?.toString() || "N/A";
                  const leaf = log.voterLeaf || "";
                  const txHash = log.txHash;
                  const isCopied = copied === txHash;

                  const generateUniqueCode = (id: number): string => {
                    const m = 1679616;
                    const a = 1664525;
                    const c = 1013904223;
                    const scrambled = (id * a + c) % m;
                    return scrambled.toString(36).toUpperCase().padStart(4, "0");
                  };
                  const code = log.tpsId ? generateUniqueCode(log.tpsId) : "—";

                  const dateStr = log.timestamp
                    ? new Date(log.timestamp).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit"
                      })
                    : "—";

                  return (
                    <tr key={`${txHash}-${idx}`} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-6 py-5">
                        <span className="font-mono text-sm text-blue-600 font-bold bg-blue-50 px-2 py-1 rounded-md">
                          #{log.blockNumber > 0 ? log.blockNumber.toString() : "0000"}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-sm text-slate-600 whitespace-nowrap">{dateStr}</span>
                      </td>
                      <td className="px-6 py-5">
                        <span className="font-black text-slate-800">TPS-{tpsId}</span>
                      </td>
                      <td className="px-6 py-5">
                        <span className="font-mono text-sm text-emerald-600 font-bold bg-emerald-50 px-2 py-1 rounded-md">
                          {code}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-slate-300" />
                          <span className="font-mono text-xs text-slate-500">
                            {leaf.slice(0, 8)}...{leaf.slice(-8)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-5 font-mono text-xs text-slate-400 group-hover:text-slate-700 transition-colors">
                        {txHash.slice(0, 12)}...{txHash.slice(-12)}
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center justify-center gap-2">
                          <button
                             onClick={() => handleCopy(txHash)}
                            className={`p-2 rounded-lg transition-all flex items-center gap-1 text-xs font-bold border ${
                              isCopied
                                ? "bg-green-50 text-green-600 border-green-200"
                                : "bg-white text-slate-400 border-slate-200 hover:text-blue-600 hover:border-blue-200 hover:shadow-sm"
                            }`}
                            title="Copy TX Hash"
                          >
                            {isCopied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                            {isCopied ? t.copied : t.copy}
                          </button>
                          <a
                            href={`https://monad-testnet.socialscan.io/tx/${txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 bg-slate-50 text-slate-400 hover:text-slate-700 rounded-lg border border-slate-200 hover:border-slate-300 transition-all"
                            title="View in Explorer"
                          >
                            <ExternalLink size={14} />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) }
      </div>
    </div>
  );
}
