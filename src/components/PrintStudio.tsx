import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileDown,
  Layers,
  Minus,
  Plus,
  Printer,
  Trash2,
  Usb,
  X,
} from 'lucide-react';
import {
  CardMember,
  CardPrintSide,
  CardStudioConfig,
  PrinterOption,
} from '../types/cardStudio';
import {
  PRINTER_OPTIONS,
  loadCustomPrinters,
  saveCustomPrinters,
} from '../utils/cardStudioStore';
import { exportMembersToCR80PDF } from '../utils/exportUtils';
import { MemberCard } from './MemberCard';

interface UsbDeviceLike {
  vendorId?: number;
  productId?: number;
  manufacturerName?: string;
  productName?: string;
}

interface WebUsbNavigator extends Navigator {
  usb?: {
    requestDevice: (options: {
      filters: { classCode?: number; vendorId?: number }[];
    }) => Promise<UsbDeviceLike>;
    getDevices?: () => Promise<UsbDeviceLike[]>;
  };
}

export interface PrintStudioProps {
  isOpen: boolean;
  members: CardMember[];
  initialIndex?: number;
  initialSide?: CardPrintSide;
  config: CardStudioConfig;
  onClose: () => void;
  onOpenPrintRoute?: (routePath: string) => void;
}

export const PrintStudio: React.FC<PrintStudioProps> = ({
  isOpen,
  members,
  initialIndex = 0,
  initialSide = 'both',
  config,
  onClose,
  onOpenPrintRoute,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [customPrinters, setCustomPrinters] = useState<PrinterOption[]>(() =>
    loadCustomPrinters()
  );
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>(
    config.selectedPrinterId || PRINTER_OPTIONS[0].id
  );
  const [addingCustomPrinter, setAddingCustomPrinter] = useState(false);
  const [customPrinterName, setCustomPrinterName] = useState('');
  const [customPrinterDuplex, setCustomPrinterDuplex] = useState(true);
  const [printSide, setPrintSide] = useState<CardPrintSide>(initialSide);
  const [copies, setCopies] = useState<number>(1);
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [blockedInIframe, setBlockedInIframe] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const allPrinters = useMemo(
    () => [...customPrinters, ...PRINTER_OPTIONS],
    [customPrinters]
  );

  // Sync previously authorized WebUSB printers silently when PrintStudio opens
  useEffect(() => {
    if (!isOpen) return;
    const usb = (navigator as WebUsbNavigator).usb;
    if (!usb?.getDevices) return;
    let active = true;
    usb
      .getDevices()
      .then((devices) => {
        if (!active || !devices.length) return;
        setCustomPrinters((prev) => {
          const next = [...prev];
          let changed = false;
          devices.forEach((dev, idx) => {
            const id = `usb-${dev.vendorId ?? 'dev'}-${dev.productId ?? idx}`;
            if (!next.some((p) => p.id === id)) {
              const label =
                [dev.manufacturerName, dev.productName].filter(Boolean).join(' ').trim() ||
                `Impressora USB (${dev.vendorId?.toString(16) || 'PC'})`;
              next.unshift({
                id,
                name: label,
                driver: 'USB · Detetada no computador',
                dpi: '300 DPI',
                supportsDuplex: true,
                isCustom: true,
                isUsb: true,
              });
              changed = true;
            }
          });
          if (changed) saveCustomPrinters(next);
          return changed ? next : prev;
        });
      })
      .catch(() => {
        // Ignored when iframe permissions policy disallows WebUSB
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Reset index and feedback whenever the studio opens
  useEffect(() => {
    if (isOpen) {
      const safeIndex = Math.max(0, Math.min(initialIndex, Math.max(0, members.length - 1)));
      setCurrentIndex(safeIndex);
      setPrintSide(initialSide);
      setStatusMessage(null);
      setBlockedInIframe(false);
    }
  }, [isOpen, initialIndex, initialSide, members.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalMembers = members.length;
  const currentMember = members[currentIndex] || members[0];
  const selectedPrinter =
    allPrinters.find((p) => p.id === selectedPrinterId) || allPrinters[0] || PRINTER_OPTIONS[0];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : prev));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev < totalMembers - 1 ? prev + 1 : prev));
  };

  const buildPrintRouteUrl = () => {
    if (members.length === 1 && currentMember) {
      return `/print/${encodeURIComponent(currentMember.id)}?side=${printSide}&copies=${copies}`;
    }
    const ids = members.map((m) => encodeURIComponent(m.id)).join(',');
    return `/print/bulk?ids=${ids}&side=${printSide}&copies=${copies}`;
  };

  const handleDetectUsbPrinter = async () => {
    const usb = (navigator as WebUsbNavigator).usb;
    if (!usb?.requestDevice) {
      setStatusMessage({
        type: 'error',
        text: 'Este navegador não suporta deteção USB direta. Clique em "Lista do PC" ou abra num separador direto para ver todas as impressoras instaladas no computador.',
      });
      return;
    }

    try {
      const device = await usb.requestDevice({ filters: [] });
      const id = `usb-${device.vendorId ?? 'dev'}-${device.productId ?? Date.now()}`;
      const label =
        [device.manufacturerName, device.productName].filter(Boolean).join(' ').trim() ||
        'Impressora USB do Computador';
      const newOption: PrinterOption = {
        id,
        name: label,
        driver: 'USB · Ligada ao computador',
        dpi: '300 DPI',
        supportsDuplex: true,
        isCustom: true,
        isUsb: true,
      };
      const updated = [newOption, ...customPrinters.filter((p) => p.id !== id)];
      setCustomPrinters(updated);
      saveCustomPrinters(updated);
      setSelectedPrinterId(id);
      setBlockedInIframe(false);
      setStatusMessage({
        type: 'success',
        text: `Impressora USB "${label}" selecionada. Clique em "Iniciar Impressão" ou abra num separador direto para enviar.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotFoundError') {
        return; // User cancelled device picker
      }
      if (name === 'SecurityError' || msg.toLowerCase().includes('permissions policy')) {
        setBlockedInIframe(true);
        setStatusMessage({
          type: 'error',
          text: 'A janela de pré-visualização bloqueia o acesso às portas USB e à lista do sistema. Use o botão "Abrir Separador Direto" abaixo para aceder às impressoras do seu computador.',
        });
        return;
      }
      setStatusMessage({
        type: 'error',
        text: 'Não foi possível aceder à porta USB. Verifique se o cabo está ligado ou escolha a impressora pelo diálogo do sistema.',
      });
    }
  };

  const handleSaveCustomPrinter = () => {
    const trimmed = customPrinterName.trim();
    if (!trimmed) return;
    const id = `pc-${Date.now()}`;
    const nextOption: PrinterOption = {
      id,
      name: trimmed,
      driver: 'Impressora instalada no computador',
      dpi: '300 DPI',
      supportsDuplex: customPrinterDuplex,
      isCustom: true,
    };
    const updated = [nextOption, ...customPrinters];
    setCustomPrinters(updated);
    saveCustomPrinters(updated);
    setSelectedPrinterId(id);
    setCustomPrinterName('');
    setAddingCustomPrinter(false);
    setStatusMessage({
      type: 'success',
      text: `Impressora "${trimmed}" guardada na lista.`,
    });
  };

  const handleRemoveCustomPrinter = (id: string) => {
    const updated = customPrinters.filter((p) => p.id !== id);
    setCustomPrinters(updated);
    saveCustomPrinters(updated);
    if (selectedPrinterId === id) {
      setSelectedPrinterId(updated[0]?.id || PRINTER_OPTIONS[0].id);
    }
  };

  const handleStartPrint = () => {
    if (members.length === 0 || !currentMember) {
      setStatusMessage({
        type: 'error',
        text: 'Nenhum cartão selecionado para iniciar a impressão.',
      });
      return;
    }

    if (printSide === 'both' && !selectedPrinter.supportsDuplex) {
      setStatusMessage({
        type: 'error',
        text: `${selectedPrinter.name} é simplex. Selecione "Frente" ou "Verso", ou use uma impressora Duplex.`,
      });
      return;
    }

    // Call window.print() synchronously inside the click gesture (never inside setTimeout)
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });

    const startedAt = Date.now();
    try {
      window.print();
    } catch {
      // Handled by fallback detection below
    } finally {
      window.removeEventListener('beforeprint', onBeforePrint);
    }

    const elapsedMs = Date.now() - startedAt;
    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (!beforePrintFired && elapsedMs < 80) {
      setBlockedInIframe(inIframe);
      setStatusMessage({
        type: 'error',
        text: inIframe
          ? 'A janela de pré-visualização bloqueia a lista de impressoras do computador. Clique em "Abrir Separador Direto" abaixo para escolher a sua impressora ou descarregue o PDF CR-80.'
          : 'O navegador não abriu o diálogo de impressão. Use Ctrl+P ou descarregue o PDF CR-80 para imprimir na impressora do computador.',
      });
      return;
    }

    setBlockedInIframe(false);
    setStatusMessage({
      type: 'success',
      text: `Diálogo de impressão concluído (${members.length} cartão(ões) × ${copies} cópia(s) · ${selectedPrinter.name}).`,
    });
  };

  const handleExportPdf = async () => {
    if (members.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Nenhum cartão selecionado para exportar em PDF.',
      });
      return;
    }
    if (printSide === 'both' && !selectedPrinter.supportsDuplex) {
      setStatusMessage({
        type: 'error',
        text: `${selectedPrinter.name} é simplex. Selecione "Frente" ou "Verso", ou use a Zebra ZC300 Duplex.`,
      });
      return;
    }
    setExportingPdf(true);
    setStatusMessage(null);
    try {
      await exportMembersToCR80PDF(members, printSide, copies, config);
      setStatusMessage({
        type: 'success',
        text: `PDF CR-80 (85.6×53.98mm) descarregado com ${members.length * copies} cartão(ões). Abra o PDF e imprima na impressora USB.`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Não foi possível gerar o PDF CR-80. Tente novamente.',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleOpenDedicatedPrintView = () => {
    if (members.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Selecione pelo menos um agente antes de abrir a rota de impressão.',
      });
      return;
    }
    const route = buildPrintRouteUrl();
    if (onOpenPrintRoute) {
      onOpenPrintRoute(route);
    } else {
      window.history.pushState({}, '', route);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  // Build flat print pages (1 CR-80 face per page: Front = Pág. 1, Back = Pág. 2)
  const printPages: { member: CardMember; face: 'front' | 'back'; key: string }[] = [];
  members.forEach((member) => {
    for (let copy = 0; copy < copies; copy++) {
      if (printSide === 'front' || printSide === 'both') {
        printPages.push({
          member,
          face: 'front',
          key: `${member.id}-copy-${copy}-front`,
        });
      }
      if (printSide === 'back' || printSide === 'both') {
        printPages.push({
          member,
          face: 'back',
          key: `${member.id}-copy-${copy}-back`,
        });
      }
    }
  });

  const sideOptions: { id: CardPrintSide; label: string }[] = [
    { id: 'front', label: 'Frente' },
    { id: 'back', label: 'Verso' },
    { id: 'both', label: 'Ambos' },
  ];

  const renderPrinterSelector = (selectId: string) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={selectId}
          className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
        >
          Impressora Selecionada
        </label>
        <button
          type="button"
          onClick={() => setAddingCustomPrinter((prev) => !prev)}
          className="text-[11px] font-bold text-[#0F2A56] hover:underline cursor-pointer"
        >
          {addingCustomPrinter ? 'Cancelar' : '+ Adicionar PC'}
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <select
          id={selectId}
          value={selectedPrinterId}
          onChange={(e) => {
            setSelectedPrinterId(e.target.value);
            setStatusMessage(null);
          }}
          className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2A56]"
        >
          {customPrinters.length > 0 && (
            <optgroup label="Impressoras do Computador / USB">
              {customPrinters.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Perfis CR-80 Predefinidos">
            {PRINTER_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        </select>

        {selectedPrinter.isCustom && (
          <button
            type="button"
            onClick={() => handleRemoveCustomPrinter(selectedPrinter.id)}
            title="Remover impressora guardada"
            aria-label="Remover impressora guardada"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-[11px] text-slate-500">{selectedPrinter.driver}</p>

      {/* Quick Actions to Access Computer Printers (OS Printer List + USB Picker) */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={handleStartPrint}
          className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0F2A56] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 shrink-0" />
          <span>Lista do PC</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDetectUsbPrinter()}
          className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0F2A56] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Usb className="w-3.5 h-3.5 shrink-0" />
          <span>Detetar USB</span>
        </button>
      </div>

      {addingCustomPrinter && (
        <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
          <input
            type="text"
            value={customPrinterName}
            onChange={(e) => setCustomPrinterName(e.target.value)}
            placeholder="Nome da impressora no Windows/Mac"
            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2A56]"
          />
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={customPrinterDuplex}
                onChange={(e) => setCustomPrinterDuplex(e.target.checked)}
                className="w-4 h-4 accent-[#0F2A56]"
              />
              <span>Frente e Verso (Duplex)</span>
            </label>
            <button
              type="button"
              disabled={!customPrinterName.trim()}
              onClick={handleSaveCustomPrinter}
              className="px-3 py-1.5 rounded-lg bg-[#0F2A56] disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer"
            >
              Guardar
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Estúdio de Impressão CR-80"
      className="cr80-print-root fixed inset-0 z-[100] bg-indigo-950/95 backdrop-blur-md flex flex-col lg:flex-row h-[100dvh] overflow-hidden print:block print:static print:inset-auto print:h-auto print:bg-white print:backdrop-blur-none print:overflow-visible"
    >
      {/* MOBILE COMPACT TOP HEADER (< lg, h-12) */}
      <header className="no-print lg:hidden h-12 shrink-0 px-2 border-b border-indigo-800/70 bg-indigo-950/90 text-white flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar Estúdio de Impressão"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-indigo-100 hover:bg-white/10 active:bg-white/15 transition cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="min-w-0 flex-1 text-center leading-tight px-1">
          <p className="text-xs font-bold text-white truncate">
            {currentMember ? currentMember.fullName : 'Sem seleção'}
          </p>
          <p className="text-[10.5px] font-mono text-indigo-200 truncate">
            {currentMember ? `${currentMember.idNumber} · ` : ''}
            {totalMembers > 0 ? `${currentIndex + 1} de ${totalMembers}` : '0 de 0'}
          </p>
        </div>

        <div className="flex items-center shrink-0">
          {totalMembers > 1 ? (
            <>
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentIndex === 0}
                aria-label="Cartão anterior"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-white disabled:opacity-35 hover:bg-white/10 transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={currentIndex >= totalMembers - 1}
                aria-label="Próximo cartão"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-white disabled:opacity-35 hover:bg-white/10 transition cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          ) : (
            <div className="w-[44px]" aria-hidden="true" />
          )}
        </div>
      </header>

      {/* DESKTOP LEFT SIDEBAR (w-80, hidden on mobile) */}
      <aside className="no-print hidden lg:flex lg:w-80 shrink-0 bg-white border-r border-indigo-900/15 flex-col justify-between p-5 overflow-y-auto">
        <div className="space-y-5">
          <div className="flex items-center gap-2.5 pb-3.5 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-[#0F2A56] text-[#F4CA4B] flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-extrabold text-slate-900">
                PrintStudio CR-80
              </h2>
              <p className="text-[11px] font-medium text-slate-500">
                Spooler Térmico PVC · 300 DPI
              </p>
            </div>
          </div>

          {/* Printer Selector & Computer Printer Access */}
          {renderPrinterSelector('studio-printer-desktop')}

          {/* Side Selector */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Lados de Impressão
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              {sideOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPrintSide(opt.id);
                    setStatusMessage(null);
                  }}
                  className={`min-h-[44px] px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    printSide === opt.id
                      ? 'bg-[#0F2A56] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {printSide === 'both' && (
              <p className="text-[11px] leading-snug text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-2">
                Se a Zebra imprimir <strong>2 cartões separados</strong>, ative{' '}
                <strong>Frente e Verso / Ambos os lados (Duplex)</strong> nas{' '}
                <strong>Preferências de Impressão</strong> da Zebra ZC300 no Windows (ou use{' '}
                <strong>Frente</strong> e depois <strong>Verso</strong> no mesmo cartão).
              </p>
            )}
          </div>

          {/* Copies Counter */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Número de Cópias (por cartão)
            </span>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setCopies((c) => Math.max(1, c - 1))}
                aria-label="Diminuir cópias"
                className="min-w-[44px] min-h-[44px] rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                {copies} {copies === 1 ? 'cópia' : 'cópias'}
              </span>
              <button
                type="button"
                onClick={() => setCopies((c) => Math.min(50, c + 1))}
                aria-label="Aumentar cópias"
                className="min-w-[44px] min-h-[44px] rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Safe Margin Guides Toggle */}
          <button
            type="button"
            onClick={() => setShowGuides((g) => !g)}
            className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
              showGuides
                ? 'bg-cyan-50 border-cyan-300 text-cyan-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4" />
              <span>Guias de Sangria (2mm)</span>
            </span>
            <span className="font-mono text-[11px] font-bold">
              {showGuides ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Status Message */}
          {statusMessage && (
            <div
              role="status"
              className={`rounded-xl p-3 border text-xs font-medium space-y-2 ${
                statusMessage.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <div className="flex items-start gap-2">
                {statusMessage.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                )}
                <span>{statusMessage.text}</span>
              </div>
              {blockedInIframe && (
                <a
                  href={buildPrintRouteUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir Separador Direto (Lista do PC)</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <button
            type="button"
            onClick={handleStartPrint}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#F4CA4B]" />
            <span>Iniciar Impressão</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 text-emerald-950 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-emerald-700" />
            <span>{exportingPdf ? 'A gerar PDF CR-80...' : 'Descarregar PDF CR-80'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Sair do Studio</span>
          </button>
        </div>
      </aside>

      {/* RIGHT AREA (Desktop Top Bar + Centered .print-container Preview + Mobile Panel + Desktop Footer) */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 print:block print:overflow-visible">
        {/* Desktop Top Bar */}
        <div className="no-print hidden lg:flex h-16 shrink-0 px-6 border-b border-indigo-800/60 bg-indigo-950/60 text-white items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-white truncate">
              {currentMember ? currentMember.fullName : 'Nenhum cartão selecionado'}
            </h3>
            <p className="font-mono text-xs text-indigo-200">
              {currentMember ? `${currentMember.idNumber} · ${currentMember.category}` : '—'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIndex === 0 || totalMembers <= 1}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-indigo-700/80 bg-indigo-900/60 hover:bg-indigo-800 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            <span className="px-3 py-2 rounded-xl bg-indigo-900/80 border border-indigo-700/70 font-mono text-xs font-bold text-indigo-100 tabular-nums">
              {totalMembers > 0 ? `${currentIndex + 1} de ${totalMembers}` : '0 de 0'}
            </span>

            <button
              type="button"
              onClick={handleNext}
              disabled={currentIndex >= totalMembers - 1 || totalMembers <= 1}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-indigo-700/80 bg-indigo-900/60 hover:bg-indigo-800 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>Seguinte</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Central Body */}
        <div className="flex-1 overflow-y-auto flex flex-col justify-between lg:justify-center print:overflow-visible print:block">
          {/* Card Preview Stage wrapped with .print-container */}
          <div className="print-container w-full px-4 py-6 sm:py-8 flex flex-col items-center justify-center print:p-0 print:block">
            {currentMember ? (
              <>
                {/* Screen Preview (scaled cleanly on < 326px mobile via fitContainer, exact on desktop) */}
                <div className="w-full max-w-[420px] flex justify-center print:hidden">
                  <MemberCard
                    member={currentMember}
                    config={config}
                    side={printSide}
                    fitContainer
                    showPrintGuides={showGuides}
                  />
                </div>

                {/* Native Print Queue (each CR-80 face rendered as an isolated 85.6mm × 53.95mm page) */}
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
            ) : (
              <div className="no-print text-center text-indigo-200 text-sm py-10">
                Nenhum cartão selecionado.
              </div>
            )}
          </div>

          {/* Mobile Rounded Controls Panel (< lg) */}
          <div className="no-print lg:hidden rounded-t-3xl bg-white px-4 pt-5 pb-4 space-y-4 shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto" aria-hidden="true" />

            {/* Mobile Printer Selector & Computer Printer Access */}
            {renderPrinterSelector('studio-printer-mobile')}

            {/* Mobile Side Selector */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Lados
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                {sideOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPrintSide(opt.id);
                      setStatusMessage(null);
                    }}
                    className={`min-h-[44px] rounded-lg text-xs font-bold transition cursor-pointer ${
                      printSide === opt.id
                        ? 'bg-[#0F2A56] text-white shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {printSide === 'both' && (
                <p className="text-[11px] leading-snug text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-2">
                  Se imprimir <strong>2 cartões separados</strong>, ative{' '}
                  <strong>Duplex / Ambos os lados</strong> nas Preferências da Zebra ZC300 no
                  Windows (ou imprima <strong>Frente</strong> e depois <strong>Verso</strong>).
                </p>
              )}
            </div>

            {/* Mobile Copies Counter */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Cópias
              </span>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setCopies((c) => Math.max(1, c - 1))}
                  aria-label="Diminuir cópias"
                  className="min-w-[44px] min-h-[44px] rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                  {copies} {copies === 1 ? 'cópia' : 'cópias'}
                </span>
                <button
                  type="button"
                  onClick={() => setCopies((c) => Math.min(50, c + 1))}
                  aria-label="Aumentar cópias"
                  className="min-w-[44px] min-h-[44px] rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mobile CR-80 PDF Download */}
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleExportPdf()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-950 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-emerald-700" />
              <span>{exportingPdf ? 'A gerar PDF CR-80...' : 'Descarregar PDF CR-80 (USB)'}</span>
            </button>

            {statusMessage && (
              <div
                role="status"
                className={`rounded-xl p-3 border text-xs font-medium space-y-2 ${
                  statusMessage.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  {statusMessage.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  )}
                  <span>{statusMessage.text}</span>
                </div>
                {blockedInIframe && (
                  <a
                    href={buildPrintRouteUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Abrir Separador Direto (Lista do PC)</span>
                  </a>
                )}
              </div>
            )}

            <p className="text-center font-mono text-[11px] text-slate-400">
              CR-80 85.6mm × 53.98mm · 300 DPI
            </p>
          </div>
        </div>

        {/* Desktop Informative Footer */}
        <footer className="no-print hidden lg:flex h-11 shrink-0 px-6 border-t border-indigo-800/60 bg-indigo-950/60 text-indigo-200 text-xs font-mono items-center justify-between">
          <span>CR-80 85.6mm × 53.98mm · 300 DPI</span>
          <span>
            {members.length} cartão(ões) · {copies} cópia(s) · {printPages.length} página(s) ·{' '}
            {printSide === 'both' ? 'Frente & Verso' : printSide === 'front' ? 'Frente' : 'Verso'}
          </span>
        </footer>

        {/* Mobile Fixed Bottom Action Bar */}
        <div className="no-print lg:hidden shrink-0 bg-white border-t border-slate-200 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleStartPrint}
            className="w-full min-h-[44px] px-4 py-3 rounded-xl bg-[#0F2A56] hover:bg-[#16386F] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Printer className="w-4.5 h-4.5 text-[#F4CA4B]" />
            <span>Iniciar Impressão</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrintStudio;
