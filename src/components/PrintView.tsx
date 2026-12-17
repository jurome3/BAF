import React, { useMemo, useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { Agent } from '../types/dga';
import { CardPrintSide } from '../types/cardStudio';
import { agentToCardMember, loadCardStudioConfig } from '../utils/cardStudioStore';
import { MemberCard } from './MemberCard';

export interface PrintViewProps {
  agents: Agent[];
  pathname: string;
  search: string;
  onExit: () => void;
}

export const PrintView: React.FC<PrintViewProps> = ({
  agents,
  pathname,
  search,
  onExit,
}) => {
  const config = useMemo(() => loadCardStudioConfig(), []);

  const parsedRoute = useMemo(() => {
    const params = new URLSearchParams(search);
    const rawSide = params.get('side');
    const initialSide: CardPrintSide =
      rawSide === 'front' || rawSide === 'back' || rawSide === 'both' ? rawSide : 'both';
    const rawCopies = Number(params.get('copies') || '1');
    const copies = Number.isFinite(rawCopies) ? Math.max(1, Math.min(50, Math.round(rawCopies))) : 1;

    const cleanPath = pathname.replace(/\/+$/, '');
    if (cleanPath === '/print/bulk') {
      const idsParam = params.get('ids') || '';
      const ids = idsParam
        .split(',')
        .map((item) => decodeURIComponent(item.trim()))
        .filter(Boolean);
      const matched =
        ids.length > 0
          ? ids
              .map(
                (id) =>
                  agents.find((a) => a.id === id) ||
                  agents.find((a) => a.cardNumber.toLowerCase() === id.toLowerCase())
              )
              .filter((a): a is Agent => Boolean(a))
          : agents.filter((a) => a.status !== 'FALECIDO');
      return { isBulk: true, initialSide, copies, matchedAgents: matched };
    }

    const match = cleanPath.match(/^\/print\/(.+)$/);
    const targetId = match ? decodeURIComponent(match[1]) : '';
    const single =
      agents.find((a) => a.id === targetId) ||
      agents.find((a) => a.cardNumber.toLowerCase() === targetId.toLowerCase()) ||
      null;

    return {
      isBulk: false,
      initialSide,
      copies,
      matchedAgents: single ? [single] : [],
    };
  }, [agents, pathname, search]);

  const [side, setSide] = useState<CardPrintSide>(parsedRoute.initialSide);

  const printQueue = useMemo(() => {
    const items: { key: string; member: ReturnType<typeof agentToCardMember> }[] = [];
    parsedRoute.matchedAgents.forEach((agent) => {
      const member = agentToCardMember(agent);
      for (let copy = 0; copy < parsedRoute.copies; copy++) {
        items.push({ key: `${agent.id}-${copy}`, member });
      }
    });
    return items;
  }, [parsedRoute.matchedAgents, parsedRoute.copies]);

  return (
    <div className="min-h-screen bg-slate-100 print:min-h-0 print:bg-white">
      {/* Isolated High-Precision @page CSS for Thermal PVC Drivers (Zebra ZC100/ZC300) */}
      <style>{`
        @page {
          size: 85.6mm 53.98mm;
          margin: 0;
        }
      `}</style>

      {/* Non-print Driver Control Bar */}
      <header className="no-print sticky top-0 z-40 bg-[#0B1D3B] text-white px-4 py-3 border-b border-indigo-800/70 shadow-sm">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-sm font-extrabold truncate">
                Impressão Térmica PVC · CR-80 (85.6mm × 53.98mm)
              </h1>
              <p className="text-[11px] font-mono text-indigo-200 truncate">
                {parsedRoute.isBulk ? 'Modo Lote (/print/bulk)' : 'Modo Individual (/print/:id)'} ·{' '}
                {printQueue.length} cartão(ões) na fila · 300 DPI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex p-1 rounded-xl bg-white/10 border border-white/15">
              {(
                [
                  { id: 'front', label: 'Frente' },
                  { id: 'back', label: 'Verso' },
                  { id: 'both', label: 'Ambos' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSide(opt.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                    side === opt.id ? 'bg-white text-[#0B1D3B]' : 'text-indigo-100 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={printQueue.length === 0}
              onClick={() => window.print()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4CA4B] hover:bg-[#e5bc41] disabled:opacity-50 text-[#0B1D3B] text-xs font-extrabold inline-flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir Agora</span>
            </button>
          </div>
        </div>
      </header>

      {/* Pure Isolated CR-80 Print Surface */}
      <main className="print-container py-8 px-4 flex flex-col items-center gap-6 print:p-0 print:block">
        {printQueue.length === 0 ? (
          <div className="no-print bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-md space-y-3 shadow-xs">
            <p className="font-display text-base font-bold text-slate-900">
              Cartão não encontrado
            </p>
            <p className="text-xs text-slate-500">
              Nenhum registo corresponde ao identificador indicado na rota de impressão.
            </p>
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2 rounded-xl bg-[#0F2A56] text-white text-xs font-bold cursor-pointer"
            >
              Voltar ao Sistema
            </button>
          </div>
        ) : (
          printQueue.map((item, idx) => (
            <div
              key={item.key}
              className={idx < printQueue.length - 1 ? 'cr80-page-break' : ''}
            >
              <MemberCard
                member={item.member}
                config={config}
                side={side}
                fitContainer
              />
            </div>
          ))
        )}
      </main>
    </div>
  );
};

export default PrintView;
