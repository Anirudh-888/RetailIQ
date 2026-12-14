import React, { useRef, useState, useEffect } from 'react';
import { Camera, RotateCcw, QrCode, Pencil, Check, User } from 'lucide-react';
import QRCode from 'qrcode';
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
  isQrFlipped,
  onToggleQrFlip,
  shopUpi,
  onUpdateShopUpi,
}) {
  const fileInputRef = useRef(null);
  const imgSrc = customAvatar || MUNIM_AVATAR_URL;

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isEditingUpi, setIsEditingUpi] = useState(false);
  const [draftShopName, setDraftShopName] = useState(shopUpi?.shopName || 'RetailIQ Kirana');
  const [draftUpiId, setDraftUpiId] = useState(shopUpi?.upiId || 'retailiq.shop@okaxis');
  const [draftAmount, setDraftAmount] = useState('');

  useEffect(() => {
    setDraftShopName(shopUpi?.shopName || 'RetailIQ Kirana');
    setDraftUpiId(shopUpi?.upiId || 'retailiq.shop@okaxis');
  }, [shopUpi]);

  useEffect(() => {
    const pa = (shopUpi?.upiId || 'retailiq.shop@okaxis').trim();
    const pn = (shopUpi?.shopName || 'RetailIQ Kirana').trim();
    const amt = Number(draftAmount || 0);
    const upiUri = `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&cu=INR${
      amt > 0 ? `&am=${amt}` : ''
    }`;

    QRCode.toDataURL(upiUri, {
      width: 180,
      margin: 1,
      color: { dark: '#0A0A0A', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [shopUpi, draftAmount]);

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

  const handleSaveUpi = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draftUpiId.trim()) return;
    onUpdateShopUpi({
      shopName: draftShopName.trim() || 'RetailIQ Kirana',
      upiId: draftUpiId.trim(),
    });
    setIsEditingUpi(false);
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

      {/* Fixed-size 3D Flip Card Container so flipping never changes layout dimensions */}
      <div className="relative flex items-center justify-center">
        {isSpeaking && !isQrFlipped && (
          <div className="absolute inset-0 rounded-2xl bg-[#0026FF]/25 blur-xl animate-pulse pointer-events-none" />
        )}
        {isListening && !isQrFlipped && (
          <div
            className="absolute inset-0 rounded-2xl bg-[#DC26FF]/20 blur-xl transition-transform duration-100 pointer-events-none"
            style={{ transform: `scale(${1 + Math.min(0.22, micLevel / 300)})` }}
          />
        )}

        <div className="flip-card-perspective h-[236px] sm:h-[252px] w-[204px] sm:w-[224px]">
          <div className={`flip-card-inner ${isQrFlipped ? 'flip-card-flipped' : ''}`}>
            {/* FRONT FACE: Digital Munim Portrait (Touch to reveal UPI QR) */}
            <div
              onClick={onToggleQrFlip}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleQrFlip();
                }
              }}
              aria-label={t('tapForQr', lang)}
              className={`flip-card-face cursor-pointer rounded-2xl overflow-hidden bg-[#0A0A0A] transition-shadow duration-300 ${
                isSpeaking
                  ? 'ring-2 ring-[#0026FF] shadow-[0_0_25px_rgba(0,38,255,0.45)] animate-munim-talk'
                  : isListening
                  ? 'ring-2 ring-[#DC2626] shadow-[0_0_25px_rgba(220,38,38,0.4)]'
                  : 'ring-1 ring-neutral-800 hover:ring-neutral-600'
              }`}
            >
              <img
                src={imgSrc}
                alt="Digital Munim"
                className="h-full w-full object-cover object-top block"
              />

              {/* Subtle bottom gradient blend */}
              <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/45 to-transparent pointer-events-none" />

              {/* Top-left subtle QR flip hint badge */}
              <div className="absolute top-2 left-2 px-2 h-7 rounded-full bg-black/70 text-white border border-neutral-700 flex items-center gap-1 text-[10px] font-semibold backdrop-blur-sm pointer-events-none">
                <QrCode className="w-3 h-3 text-blue-400" />
                <span>{t('qrBadge', lang)}</span>
              </div>

              {/* Top-right Upload / Reset Photo buttons */}
              <div
                className="absolute top-2 right-2 flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                {customAvatar && onResetAvatar && (
                  <button
                    type="button"
                    onClick={onResetAvatar}
                    title={t('resetPhoto', lang)}
                    className="w-7 h-7 rounded-full bg-black/75 hover:bg-black text-neutral-300 hover:text-white border border-neutral-700 flex items-center justify-center backdrop-blur-sm transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
                {onUploadAvatar && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title={t('changePhoto', lang)}
                    className="px-2 h-7 rounded-full bg-black/75 hover:bg-[#0026FF] text-white border border-neutral-700 hover:border-[#0026FF] flex items-center gap-1 text-[10px] font-semibold backdrop-blur-sm transition-colors"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{t('changePhoto', lang)}</span>
                  </button>
                )}
              </div>

              {/* Bottom Status Overlay: Talking / Listening / Tap for QR */}
              {isSpeaking ? (
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#0026FF]/95 text-white text-[10px] font-bold flex items-center gap-2 shadow-lg whitespace-nowrap pointer-events-none">
                  <span className="flex items-end gap-[2px] h-3">
                    <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-1" />
                    <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-2" />
                    <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-3" />
                    <span className="w-[3px] h-full bg-white rounded-full origin-bottom animate-eq-4" />
                  </span>
                  <span>{t('speakingKannada', lang)}</span>
                </div>
              ) : isListening ? (
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#DC2626]/95 text-white text-[10px] font-bold flex items-center gap-2 shadow-lg whitespace-nowrap pointer-events-none">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  <span>{t('listeningNow', lang)}</span>
                </div>
              ) : (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/70 border border-neutral-700/80 text-[10px] text-neutral-200 font-medium whitespace-nowrap pointer-events-none">
                  {t('tapForQr', lang)}
                </div>
              )}
            </div>

            {/* BACK FACE: Shopkeeper UPI QR Code (Touch card to flip back) */}
            <div
              onClick={() => {
                if (!isEditingUpi) onToggleQrFlip();
              }}
              className="flip-card-face flip-card-back rounded-2xl bg-white text-slate-900 border-2 border-[#0026FF] p-3 flex flex-col justify-between shadow-lg cursor-pointer overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-slate-900 truncate">
                    {shopUpi?.shopName || 'RetailIQ Kirana'}
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-[#0026FF]">
                    {t('scanToPayUpi', lang)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsEditingUpi((v) => !v);
                  }}
                  className="px-2 h-7 rounded-lg bg-slate-100 hover:bg-[#0026FF] hover:text-white text-slate-700 text-[10px] font-bold flex items-center gap-1 transition-colors shrink-0"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t('edit', lang)}</span>
                </button>
              </div>

              {isEditingUpi ? (
                <form
                  onSubmit={handleSaveUpi}
                  onClick={(e) => e.stopPropagation()}
                  className="space-y-1.5 my-auto"
                >
                  <input
                    type="text"
                    value={draftShopName}
                    onChange={(e) => setDraftShopName(e.target.value)}
                    placeholder={t('shopNamePlaceholder', lang)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                  <input
                    type="text"
                    required
                    value={draftUpiId}
                    onChange={(e) => setDraftUpiId(e.target.value)}
                    placeholder="shop@okaxis"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                  <input
                    type="number"
                    min="0"
                    value={draftAmount}
                    onChange={(e) => setDraftAmount(e.target.value)}
                    placeholder={t('optionalQrAmount', lang)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded-lg bg-[#0026FF] text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('saveChanges', lang)}</span>
                  </button>
                </form>
              ) : (
                <>
                  {/* Scannable QR Image */}
                  <div className="flex flex-col items-center justify-center my-auto">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Shopkeeper UPI QR Code"
                        className="w-[126px] h-[126px] sm:w-[138px] sm:h-[138px] rounded-lg border border-slate-200 p-1 bg-white"
                      />
                    ) : (
                      <div className="w-[126px] h-[126px] bg-slate-100 rounded-lg flex items-center justify-center text-xs text-slate-400">
                        QR
                      </div>
                    )}
                    <div className="mt-1 text-[10px] font-mono font-bold text-slate-700 truncate max-w-full">
                      {shopUpi?.upiId || 'retailiq.shop@okaxis'}
                      {Number(draftAmount) > 0 ? ` · ₹${draftAmount}` : ''}
                    </div>
                  </div>

                  {/* Flip back hint */}
                  <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#0026FF] pt-1 border-t border-slate-100">
                    <User className="w-3 h-3" />
                    <span>{t('tapToFlipBack', lang)}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
