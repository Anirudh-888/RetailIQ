import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  Square,
  RotateCcw,
  PenLine,
  Send,
  Sparkles,
  Loader2,
} from 'lucide-react';
import MunimAvatar from './MunimAvatar';
import { t, subT } from '../data/i18n';

export default function DigitalMunimCard({
  lang,
  speechText,
  isSpeaking,
  isLoadingVoice,
  isListening,
  isProcessingSpeech,
  micLevel,
  activeWordCharIndex,
  customAvatar,
  onUploadAvatar,
  onResetAvatar,
  isQrFlipped,
  onToggleQrFlip,
  shopUpi,
  onUpdateShopUpi,
  onTapSpeak,
  onListenToggle,
  onPlayAgain,
  onSampleSale,
  onSampleKhata,
  onLowStockQuery,
  onDayDebrief,
  onScrollToManual,
  onTextCommand,
}) {
  const [commandInput, setCommandInput] = useState('');

  const handleSubmitCommand = (e) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    onTextCommand(commandInput.trim());
    setCommandInput('');
  };

  // Highlight active spoken portion in Royal Blue while Digital Munim is speaking
  const renderHighlightedSpeech = () => {
    if (!isSpeaking || activeWordCharIndex < 0) {
      return (
        <p className="text-[13px] sm:text-sm leading-relaxed text-slate-800 font-medium break-words whitespace-normal">
          {speechText}
        </p>
      );
    }
    const splitAt = Math.min(speechText.length, Math.max(0, activeWordCharIndex + 12));
    const activePart = speechText.slice(0, splitAt);
    const remainingPart = speechText.slice(splitAt);
    return (
      <p className="text-[13px] sm:text-sm leading-relaxed font-medium break-words whitespace-normal">
        <span className="text-[#0026FF] font-semibold transition-colors">{activePart}</span>
        <span className="text-slate-600">{remainingPart}</span>
      </p>
    );
  };

  return (
    <div className="bg-[#0A0A0A] text-white rounded-2xl p-4 sm:p-5 flex flex-col justify-between shadow-lg border border-neutral-800 h-full min-w-0 w-full">
      {/* Top White Speech Bubble — Extended fixed-height 3+ line container so layout never jumps */}
      <div className="relative bg-white rounded-2xl p-3.5 sm:p-4 shadow-md min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isSpeaking ? 'bg-[#0026FF] animate-ping' : 'bg-[#0026FF]'
              }`}
            />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
              {t('munimSays', lang)}
            </span>
          </div>
          <span className="text-[10px] font-medium text-slate-400 shrink-0">
            {subT('munimSays', lang)}
          </span>
        </div>

        {/* Fixed 3-4 line height box so longer dialogues wrap neatly into 3+ lines without resizing the layout */}
        <div className="h-[88px] sm:h-[96px] overflow-y-auto pr-1 flex items-start">
          {renderHighlightedSpeech()}
        </div>

        {/* Speech bubble pointer */}
        <div className="w-4 h-4 bg-white rotate-45 absolute -bottom-2 left-1/2 -translate-x-1/2" />
      </div>

      {/* Middle 3D Flip Card: Agent Portrait <-> Shopkeeper UPI QR Code */}
      <div className="py-2 flex items-center justify-center">
        <MunimAvatar
          lang={lang}
          isSpeaking={isSpeaking}
          isListening={isListening}
          micLevel={micLevel}
          customAvatar={customAvatar}
          onUploadAvatar={onUploadAvatar}
          onResetAvatar={onResetAvatar}
          isQrFlipped={isQrFlipped}
          onToggleQrFlip={onToggleQrFlip}
          shopUpi={shopUpi}
          onUpdateShopUpi={onUpdateShopUpi}
        />
      </div>

      {/* Bottom Voice & Quick-Action Controls */}
      <div className="space-y-2.5 min-w-0">
        {/* Primary Mic + Listen/Stop Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTapSpeak}
            disabled={isProcessingSpeech}
            className={`flex-1 min-w-0 min-h-[46px] px-3.5 py-2.5 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
              isListening
                ? 'bg-[#DC2626] text-white shadow-lg shadow-red-600/30'
                : isProcessingSpeech
                ? 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                : 'bg-white text-[#0A0A0A] hover:bg-slate-100 shadow-md'
            }`}
          >
            {isProcessingSpeech ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-blue-400 shrink-0" />
                <span className="truncate">{t('processingSpeech', lang)}</span>
              </>
            ) : isListening ? (
              <>
                <MicOff className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('listeningNow', lang)}</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4 text-[#0026FF] shrink-0" />
                <span className="truncate">{t('tapAndSpeak', lang)}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onListenToggle}
            className={`shrink-0 min-h-[46px] px-4 py-2.5 rounded-full font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition-colors ${
              isSpeaking
                ? 'bg-[#0026FF] border-[#0026FF] text-white'
                : 'bg-neutral-900 border-neutral-700 text-white hover:border-neutral-500'
            }`}
          >
            {isSpeaking ? (
              isLoadingVoice ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('stop', lang)}</span>
                </>
              ) : (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{t('stop', lang)}</span>
                </>
              )
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-blue-400" />
                <span>{t('listen', lang)}</span>
              </>
            )}
          </button>
        </div>

        {/* Live Microphone Volume Bar (reserved height slot when listening) */}
        {isListening && (
          <div className="w-full h-1.5 rounded-full bg-neutral-800 overflow-hidden">
            <div
              className="h-full bg-[#DC2626] transition-all duration-75 rounded-full"
              style={{ width: `${Math.max(8, micLevel)}%` }}
            />
          </div>
        )}

        {/* 2x2 Grid of Quick-Demo Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSampleSale}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900/90 border border-neutral-800 hover:border-neutral-600 text-left transition-colors min-w-0"
          >
            <div className="text-xs font-semibold text-white leading-tight truncate">{t('sampleSale', lang)}</div>
            <div className="text-[10px] text-neutral-400 leading-tight mt-0.5 truncate">{subT('sampleSale', lang)}</div>
          </button>

          <button
            type="button"
            onClick={onSampleKhata}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900/90 border border-neutral-800 hover:border-neutral-600 text-left transition-colors min-w-0"
          >
            <div className="text-xs font-semibold text-white leading-tight truncate">{t('sampleKhataCredit', lang)}</div>
            <div className="text-[10px] text-neutral-400 leading-tight mt-0.5 truncate">{subT('sampleKhataCredit', lang)}</div>
          </button>

          <button
            type="button"
            onClick={onLowStockQuery}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900/90 border border-neutral-800 hover:border-neutral-600 text-left transition-colors min-w-0"
          >
            <div className="text-xs font-semibold text-white leading-tight truncate">{t('lowStockQuery', lang)}</div>
            <div className="text-[10px] text-neutral-400 leading-tight mt-0.5 truncate">{subT('lowStockQuery', lang)}</div>
          </button>

          <button
            type="button"
            onClick={onDayDebrief}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900/90 border border-neutral-800 hover:border-neutral-600 text-left transition-colors min-w-0"
          >
            <div className="text-xs font-semibold text-white leading-tight truncate">{t('endOfDayDebrief', lang)}</div>
            <div className="text-[10px] text-neutral-400 leading-tight mt-0.5 truncate">{subT('endOfDayDebrief', lang)}</div>
          </button>
        </div>

        {/* Quick-type Voice Question / Command Input */}
        <form onSubmit={handleSubmitCommand} className="flex items-center gap-1.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder={t('typeVoiceFallbackPlaceholder', lang)}
              className="w-full min-h-[40px] pl-8 pr-3 py-1.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#0026FF]"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 min-h-[40px] px-3 rounded-xl bg-neutral-800 hover:bg-[#0026FF] text-white text-xs font-semibold transition-colors flex items-center gap-1"
            aria-label={t('sendCommand', lang)}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Link Button: Write an entry yourself */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onScrollToManual}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 py-1 min-h-[36px] transition-colors"
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>{t('writeEntryYourself', lang)}</span>
            <span className="text-neutral-500">· {subT('writeEntryYourself', lang)}</span>
          </button>
        </div>

        {/* Bottom Spoken Script Bar */}
        <div className="pt-2.5 border-t border-neutral-800 flex items-center justify-between gap-2 min-w-0 overflow-hidden">
          <div className="min-w-0 flex-1 overflow-hidden">
            <span className="text-[10px] uppercase tracking-wider text-neutral-500 block">
              {t('spokenScript', lang)}
            </span>
            <p className="text-[11px] text-neutral-300 truncate">{speechText}</p>
          </div>
          <button
            type="button"
            onClick={onPlayAgain}
            className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 hover:border-neutral-500 text-[11px] font-semibold text-white flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t('playAgain', lang)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
