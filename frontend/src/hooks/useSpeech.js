import { useState, useRef, useCallback, useEffect } from 'react';

export function splitIntoSentences(text) {
  const clean = (text || '').trim();
  if (!clean) return [];

  // Split on sentence endings (. ! ? । :) followed by whitespace
  const rawParts = clean.split(/(?<=[.!?।:])\s+/).filter(Boolean);
  if (rawParts.length <= 1) return [clean];

  // Only merge tiny numbering fragments (< 6 chars like "1.")
  const merged = [];
  for (const part of rawParts) {
    if (merged.length > 0 && merged[merged.length - 1].length < 6) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
    } else {
      merged.push(part);
    }
  }
  return merged;
}

function buildStreamUrl(sentence, targetLang) {
  return `/api/voice/tts?lang=${encodeURIComponent(targetLang)}&text=${encodeURIComponent(sentence)}`;
}

function downsampleBuffer(buffer, inputSampleRate, targetSampleRate = 16000) {
  if (targetSampleRate >= inputSampleRate) {
    return buffer;
  }
  const sampleRateRatio = inputSampleRate / targetSampleRate;
  const newLength = Math.round(buffer.length / sampleRateRatio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function encodeWavFromFloat32(samples, sampleRate = 16000) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export function useSpeech(lang) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingVoice, setIsLoadingVoice] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessingSpeech, setIsProcessingSpeech] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [activeWordCharIndex, setActiveWordCharIndex] = useState(-1);

  const activeAudioRef = useRef(null);
  const playbackRunIdRef = useRef(0);
  const abortControllersRef = useRef([]);
  const blobUrlCacheRef = useRef(new Map()); // key: `${lang}:${sentence}` -> blobUrl
  const timerRef = useRef(null);
  const prewarmDebounceRef = useRef(null);

  // Mic capture refs
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const processorRef = useRef(null);
  const pcmChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const nativeTranscriptReceivedRef = useRef(false);
  const onResultCallbackRef = useRef(null);
  const onErrorCallbackRef = useRef(null);
  const isListeningRef = useRef(false);
  const silenceTimerRef = useRef(null);
  const hasSpokenRef = useRef(false);

  const speechSynthSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const SpeechRecognitionClass =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    if (speechSynthSupported) {
      window.speechSynthesis.getVoices();
    }
  }, [speechSynthSupported]);

  const stopSpeaking = useCallback(() => {
    playbackRunIdRef.current += 1;

    for (const ctrl of abortControllersRef.current) {
      try {
        ctrl.abort();
      } catch {
        // ignore
      }
    }
    abortControllersRef.current = [];

    if (activeAudioRef.current) {
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current.ontimeupdate = null;
      activeAudioRef.current.onplaying = null;
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (speechSynthSupported) {
      window.speechSynthesis.cancel();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsSpeaking(false);
    setIsLoadingVoice(false);
    setActiveWordCharIndex(-1);
  }, [speechSynthSupported]);

  const speakWithBrowserFallback = useCallback(
    (text, targetLang, onDone, runId) => {
      if (runId !== playbackRunIdRef.current) return;

      setIsLoadingVoice(false);
      if (!speechSynthSupported) {
        setIsSpeaking(false);
        setActiveWordCharIndex(-1);
        if (onDone) onDone();
        return;
      }

      const voices = window.speechSynthesis.getVoices();
      const hasMatchingKannadaVoice = voices.some((v) => v.lang.toLowerCase().startsWith('kn'));

      // CRITICAL GUARD: Never feed Kannada text to Windows speechSynthesis when no kn-IN voice exists,
      // because Windows skips all Kannada letters and reads ONLY the ASCII digits!
      if (targetLang === 'kn' && !hasMatchingKannadaVoice) {
        setIsSpeaking(false);
        setActiveWordCharIndex(-1);
        if (onDone) onDone();
        return;
      }

      const totalChars = text.length;
      const estimatedMs = Math.max(2000, totalChars * 55);
      const startTime = Date.now();

      timerRef.current = setInterval(() => {
        if (runId !== playbackRunIdRef.current) {
          clearInterval(timerRef.current);
          return;
        }
        const elapsed = Date.now() - startTime;
        const progress = Math.min(1, elapsed / estimatedMs);
        setActiveWordCharIndex(Math.floor(progress * totalChars));
      }, 90);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang === 'kn' ? 'kn-IN' : 'en-IN';
      utterance.rate = 0.96;

      const preferredVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang === 'kn' ? 'kn' : 'en-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang === 'kn' ? 'kn' : 'en'));
      if (preferredVoice) utterance.voice = preferredVoice;

      utterance.onboundary = (event) => {
        if (typeof event.charIndex === 'number') {
          setActiveWordCharIndex(event.charIndex);
        }
      };

      const finish = () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (runId === playbackRunIdRef.current) {
          setIsSpeaking(false);
          setActiveWordCharIndex(-1);
          if (onDone) onDone();
        }
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    },
    [speechSynthSupported]
  );

  const fetchSentenceBlobUrl = useCallback(async (sentence, targetLang, signal) => {
    const cacheKey = `${targetLang}:${sentence}`;
    const existing = blobUrlCacheRef.current.get(cacheKey);
    if (existing) return existing;

    const res = await fetch(buildStreamUrl(sentence, targetLang), { signal });
    if (!res.ok) throw new Error('TTS request failed');

    const blob = await res.blob();
    if (!blob || blob.size === 0) throw new Error('Empty audio blob');

    const blobUrl = URL.createObjectURL(blob);
    blobUrlCacheRef.current.set(cacheKey, blobUrl);

    // Cap client cache at 120 items
    if (blobUrlCacheRef.current.size > 120) {
      const oldestKey = blobUrlCacheRef.current.keys().next().value;
      const oldestUrl = blobUrlCacheRef.current.get(oldestKey);
      blobUrlCacheRef.current.delete(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
    }
    return blobUrl;
  }, []);

  /**
   * Parallel Sentence-Pipelined Playback:
   * - Launches parallel fetches for all sentence chunks immediately at t=0
   * - Plays Sentence 0 the instant it's ready (or at 0ms from client/server cache)
   * - Never triggers broken digit-only Windows speechSynthesis for Kannada
   */
  const speak = useCallback(
    (text, overrideLang, onDone) => {
      stopSpeaking();
      const cleanText = (text || '').trim();
      if (!cleanText) return;

      const runId = ++playbackRunIdRef.current;
      const targetLang = overrideLang || lang;
      const sentences = splitIntoSentences(cleanText);

      const startOffsets = [];
      let cursor = 0;
      for (const s of sentences) {
        const idx = cleanText.indexOf(s, cursor);
        startOffsets.push(idx >= 0 ? idx : cursor);
        cursor = (idx >= 0 ? idx : cursor) + s.length;
      }

      setIsSpeaking(true);
      setIsLoadingVoice(true);
      setActiveWordCharIndex(0);

      // Launch parallel fetch promises for ALL sentences immediately
      const fetchPromises = sentences.map((s) => {
        const controller = new AbortController();
        abortControllersRef.current.push(controller);
        return fetchSentenceBlobUrl(s, targetLang, controller.signal);
      });

      const playIndex = async (idx) => {
        if (runId !== playbackRunIdRef.current) return;

        if (idx >= sentences.length) {
          setIsSpeaking(false);
          setIsLoadingVoice(false);
          setActiveWordCharIndex(-1);
          if (onDone) onDone();
          return;
        }

        const sentenceText = sentences[idx];
        const baseOffset = startOffsets[idx];

        try {
          const blobUrl = await fetchPromises[idx];
          if (runId !== playbackRunIdRef.current) return;

          const audio = new Audio(blobUrl);
          activeAudioRef.current = audio;

          audio.onplaying = () => {
            if (runId === playbackRunIdRef.current) {
              setIsLoadingVoice(false);
            }
          };

          audio.ontimeupdate = () => {
            if (runId !== playbackRunIdRef.current) return;
            if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
              const ratio = Math.min(1, audio.currentTime / audio.duration);
              setActiveWordCharIndex(baseOffset + Math.floor(ratio * sentenceText.length));
            }
          };

          audio.onended = () => {
            if (runId !== playbackRunIdRef.current) return;
            setActiveWordCharIndex(baseOffset + sentenceText.length);
            playIndex(idx + 1);
          };

          audio.onerror = () => {
            if (runId === playbackRunIdRef.current) {
              playIndex(idx + 1);
            }
          };

          await audio.play();
        } catch (err) {
          if (runId !== playbackRunIdRef.current) return;
          if (err?.name === 'AbortError') return;
          if (idx === 0) {
            speakWithBrowserFallback(cleanText, targetLang, onDone, runId);
          } else {
            playIndex(idx + 1);
          }
        }
      };

      playIndex(0);
    },
    [lang, stopSpeaking, fetchSentenceBlobUrl, speakWithBrowserFallback]
  );

  /**
   * Background Pre-Warming (near-zero debounce):
   * Warms both backend disk+memory cache AND client Blob cache for instant 0ms playback.
   */
  const prewarmScripts = useCallback(
    (scriptList, overrideLang) => {
      if (prewarmDebounceRef.current) {
        clearTimeout(prewarmDebounceRef.current);
      }
      const targetLang = overrideLang || lang;

      prewarmDebounceRef.current = setTimeout(() => {
        const sentenceSet = new Set();
        const leadSentences = [];
        for (const script of scriptList) {
          const parts = splitIntoSentences(script);
          parts.forEach((sentence, i) => {
            if (sentence) {
              sentenceSet.add(sentence);
              if (i === 0) leadSentences.push(sentence);
            }
          });
        }
        const texts = Array.from(sentenceSet);
        if (texts.length === 0) return;

        fetch('/api/voice/prewarm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts, lang: targetLang }),
        })
          .then(() => {
            // Also warm lead sentences in client memory for 0ms click response
            for (const s of leadSentences.slice(0, 6)) {
              fetchSentenceBlobUrl(s, targetLang).catch(() => {});
            }
          })
          .catch(() => {});
      }, 60);
    },
    [lang, fetchSentenceBlobUrl]
  );

  const cleanupMicResources = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    isListeningRef.current = false;
    setIsListening(false);
    setMicLevel(0);
  }, []);

  const stopListening = useCallback(async () => {
    if (!isListeningRef.current) return;

    // Give Chrome SpeechRecognition a brief 350ms window after stop() to emit its final result
    if (recognitionRef.current && !nativeTranscriptReceivedRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
    }

    const capturedChunks = [...pcmChunksRef.current];
    const inputSampleRate = audioCtxRef.current?.sampleRate || 44100;
    const alreadyHandled = nativeTranscriptReceivedRef.current;

    cleanupMicResources();

    if (alreadyHandled) {
      return;
    }

    if (capturedChunks.length === 0) {
      if (onErrorCallbackRef.current) onErrorCallbackRef.current('no-audio');
      return;
    }

    const totalLen = capturedChunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of capturedChunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const downsampled = downsampleBuffer(merged, inputSampleRate, 16000);
    const wavBlob = encodeWavFromFloat32(downsampled, 16000);

    setIsProcessingSpeech(true);
    try {
      const res = await fetch(`/api/voice/stt?lang=${lang}`, {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: wavBlob,
      });
      if (!res.ok) {
        throw new Error('STT failed');
      }
      const data = await res.json();
      setIsProcessingSpeech(false);
      if (data.transcript && data.transcript.trim()) {
        if (onResultCallbackRef.current) {
          onResultCallbackRef.current(data.transcript.trim());
        }
      } else {
        if (onErrorCallbackRef.current) onErrorCallbackRef.current('no-speech');
      }
    } catch {
      setIsProcessingSpeech(false);
      if (onErrorCallbackRef.current) onErrorCallbackRef.current('stt-unavailable');
    }
  }, [cleanupMicResources, lang]);

  const startListening = useCallback(
    async (onResult, onError) => {
      stopSpeaking();
      cleanupMicResources();

      onResultCallbackRef.current = onResult;
      onErrorCallbackRef.current = onError;
      nativeTranscriptReceivedRef.current = false;
      pcmChunksRef.current = [];
      hasSpokenRef.current = false;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (onError) onError('not-supported');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;

        const source = audioCtx.createMediaStreamSource(stream);
        const processor = audioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        const silentGain = audioCtx.createGain();
        silentGain.gain.value = 0;

        processor.onaudioprocess = (event) => {
          if (!isListeningRef.current) return;
          const inputData = event.inputBuffer.getChannelData(0);
          pcmChunksRef.current.push(new Float32Array(inputData));

          let sumSq = 0;
          for (let i = 0; i < inputData.length; i++) {
            sumSq += inputData[i] * inputData[i];
          }
          const rms = Math.sqrt(sumSq / inputData.length);
          const level = Math.min(100, Math.round(rms * 420));
          setMicLevel(level);

          if (rms > 0.015) {
            hasSpokenRef.current = true;
            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }
          } else if (hasSpokenRef.current && !silenceTimerRef.current) {
            silenceTimerRef.current = setTimeout(() => {
              stopListening();
            }, 1200);
          }
        };

        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(audioCtx.destination);

        isListeningRef.current = true;
        setIsListening(true);

        if (SpeechRecognitionClass) {
          try {
            const recognition = new SpeechRecognitionClass();
            recognition.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
            recognition.interimResults = false;
            recognition.maxAlternatives = 1;

            recognition.onresult = (event) => {
              const transcript = event.results?.[0]?.[0]?.transcript || '';
              if (transcript.trim()) {
                nativeTranscriptReceivedRef.current = true;
                cleanupMicResources();
                if (onResultCallbackRef.current) {
                  onResultCallbackRef.current(transcript.trim());
                }
              }
            };

            recognition.onerror = () => {};
            recognition.onend = () => {};

            recognitionRef.current = recognition;
            recognition.start();
          } catch {
            // WAV recorder fallback handles transcription
          }
        }
      } catch (err) {
        cleanupMicResources();
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          if (onError) onError('permission-denied');
        } else {
          if (onError) onError('mic-error');
        }
      }
    },
    [SpeechRecognitionClass, cleanupMicResources, lang, stopListening, stopSpeaking]
  );

  useEffect(() => {
    const cache = blobUrlCacheRef.current;
    return () => {
      if (prewarmDebounceRef.current) clearTimeout(prewarmDebounceRef.current);
      stopSpeaking();
      cleanupMicResources();
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, [stopSpeaking, cleanupMicResources]);

  return {
    isSpeaking,
    isLoadingVoice,
    isListening,
    isProcessingSpeech,
    micLevel,
    activeWordCharIndex,
    speak,
    stopSpeaking,
    prewarmScripts,
    startListening,
    stopListening,
  };
}
