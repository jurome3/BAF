import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, FileDown, Printer } from 'lucide-react';
import { Agent } from '../types/dga';
import { CardPrintSide } from '../types/cardStudio';
import { agentToCardMember, loadCardStudioConfig } from '../utils/cardStudioStore';
import { exportMembersToCR80PDF } from '../utils/exportUtils';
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
  const [exportingPdf, setExportingPdf] = useState(false);
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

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

  const printPages = useMemo(() => {
    const pages: {
      key: string;
      member: ReturnType<typeof agentToCardMember>;
      face: 'front' | 'back';
    }[] = [];
    printQueue.forEach((item) => {
      if (side === 'front' || side === 'both') {
        pages.push({ key: `${item.key}-front`, member: item.member, face: 'front' });
      }
      if (side === 'back' || side === 'both') {
        pages.push({ key: `${item.key}-back`, member: item.member, face: 'back' });
      }
    });
    return pages;
  }, [printQueue, side]);

  const handlePrintNow = () => {
    if (printQueue.length === 0) return;
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });
    const startedAt = Date.now();
    try {
      window.print();
    } catch {
      // handled below
    } finally {
      window.removeEventListener('beforeprint', onBeforePrint);
    }

    const elapsedMs = Date.now() - startedAt;
    if (!beforePrintFired && elapsedMs < 80) {
      setNotice({
        type: 'error',
        text: 'A janela de pré-visualização bloqueou o diálogo nativo do navegador. Descarregue o PDF CR-80 ou abra o sistema num separador direto para imprimir via USB.',
      });
    } else {
      setNotice(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (parsedRoute.matchedAgents.length === 0) return;
    setExportingPdf(true);
    setNotice(null);
    try {
      await exportMembersToCR80PDF(
        parsedRoute.matchedAgents.map(agentToCardMember),
        side,
        parsedRoute.copies,
        config
      );
      setNotice({
        type: 'success',
        text: 'PDF CR-80 (85.6×53.98mm) descarregado. Abra-o no leitor de PDF para enviar para a impressora USB.',
      });
    } catch {
      setNotice({
        type: 'error',
        text: 'Erro ao gerar o PDF CR-80.',
      });
    } finally {
      setExportingPdf(false);
    }
  };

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
              disabled={printQueue.length === 0 || exportingPdf}
              onClick={() => void handleDownloadPdf()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#052e16] text-xs font-extrabold inline-flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>{exportingPdf ? 'A gerar PDF...' : 'PDF CR-80'}</span>
            </button>

            <button
              type="button"
              disabled={printQueue.length === 0}
              onClick={handlePrintNow}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4CA4B] hover:bg-[#e5bc41] disabled:opacity-50 text-[#0B1D3B] text-xs font-extrabold inline-flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir Agora</span>
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="no-print max-w-3xl mx-auto px-4 pt-4">
          <div
            role="status"
            className={`rounded-xl p-3 border text-xs font-medium flex items-start gap-2 ${
              notice.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {notice.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            )}
            <span>{notice.text}</span>
          </div>
        </div>
      )}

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
          <>
            <div className="flex flex-col items-center gap-6 print:hidden">
              {printQueue.map((item) => (
                <div key={item.key}>
                  <MemberCard
                    member={item.member}
                    config={config}
                    side={side}
                    fitContainer
                  />
                </div>
              ))}
            </div>
            <div className="hidden print:block cr80-print-queue">
              {printPages.map((page, idx) => (
                <div
                  key={page.key}
                  className={idx < printPages.length - 1 ? 'cr80-page-break' : ''}
                >
                  <MemberCard
                    member={page.member}
                    config={config}
                    side={page.face}
                    fitContainer={false}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default PrintView;
