import React, { useRef } from 'react';
import { Camera, RotateCcw } from 'lucide-react';
import { MUNIM_AVATAR_URL } from '../data/seedData';
import { t } from '../data/i18n';

export default function MunimAvatar({
  lang,
  isSpeaking,
  isListening,
  micLevel = 0,
  customAvatar,
  onUploadAvatar,
  onResetAvatar,
}) {
  const fileInputRef = useRef(null);
  const imgSrc = customAvatar || MUNIM_AVATAR_URL;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && onUploadAvatar) {
        onUploadAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="relative flex flex-col items-center justify-center my-1 select-none w-full">
      {/* Hidden file input for user photo replacement */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Animated Aura when speaking or listening */}
      <div className="relative flex items-center justify-center">
        {isSpeaking && (
          <div className="absolute inset-0 rounded-2xl bg-[#0026FF]/25 blur-xl animate-pulse pointer-events-none" />
        )}
        {isListening && (
          <div
            className="absolute inset-0 rounded-2xl bg-[#DC2626]/30 blur-xl transition-transform duration-100 pointer-events-none"
            style={{ transform: `scale(${1 + Math.min(0.22, micLevel / 300)})` }}
          />
        )}

        {/* Real Portrait Container */}
        <div
          className={`relative rounded-2xl overflow-hidden bg-[#0A0A0A] transition-all duration-300 ${
            isSpeaking
              ? 'ring-2 ring-[#0026FF] shadow-[0_0_25px_rgba(0,38,255,0.45)] animate-munim-talk'
              : isListening
              ? 'ring-2 ring-[#DC2626] shadow-[0_0_25px_rgba(220,38,38,0.4)]'
              : 'ring-1 ring-neutral-800'
          }`}
        >
          <img
            src={imgSrc}
            alt="Digital Munim"
            className="h-52 sm:h-60 w-44 sm:w-52 object-cover object-top block"
          />

          {/* Subtle bottom gradient to blend cleanly into dark card */}
          <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/40 to-transparent pointer-events-none" />

          {/* Upload / Replace Agent Photo Button */}
          <div className="absolute top-2 right-2 flex items-center gap-1">
            {customAvatar && onResetAvatar && (
              <button
                type="button"
                onClick={onResetAvatar}
                title={t('resetPhoto', lang)}
                className="w-8 h-8 rounded-full bg-black/70 hover:bg-black text-neutral-300 hover:text-white border border-neutral-700 flex items-center justify-center backdrop-blur-sm transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            {onUploadAvatar && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={t('changePhoto', lang)}
                className="px-2.5 h-8 rounded-full bg-black/75 hover:bg-[#0026FF] text-white border border-neutral-700 hover:border-[#0026FF] flex items-center gap-1 text-[10px] font-semibold backdrop-blur-sm transition-colors"
              >
                <Camera className="w-3 h-3" />
                <span>{t('changePhoto', lang)}</span>
              </button>
            )}
          </div>

          {/* Live Talking Equalizer Overlay */}
          {isSpeaking && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#0026FF]/95 text-white text-[10px] font-bold flex items-center gap-2 shadow-lg whitespace-nowrap">
              <span className="flex items-end gap-[2px] h-3">
                <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-1" />
                <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-2" />
                <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-3" />
                <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-4" />
              </span>
              <span>{t('speakingKannada', lang)}</span>
            </div>
          )}

          {/* Live Mic Input Level Overlay */}
          {isListening && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#DC2626]/95 text-white text-[10px] font-bold flex items-center gap-2 shadow-lg whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-white animate-ping" />
              <span>{t('listeningNow', lang)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
