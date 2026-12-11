import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

const isNativeAndroid =
  typeof Capacitor?.isNativePlatform === 'function' &&
  Capacitor.isNativePlatform() &&
  Capacitor.getPlatform() === 'android';

if (isNativeAndroid) {
  window.JARVIS_NATIVE_SPEECH = true;
  window.JARVIS_REQUEST_NATIVE_SPEECH_PERMISSION = async () => {
    let status = await SpeechRecognition.checkPermissions();
    if (status?.speechRecognition !== 'granted') {
      status = await SpeechRecognition.requestPermissions();
    }
    return status;
  };

  function speechErrorCode(error) {
    const code = String(error?.code || '').toLowerCase();
    const knownCodes = ['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported', 'no-speech', 'unknown'];
    if (knownCodes.includes(code)) return code;
    const message = `${code} ${error?.message || error || ''}`.toLowerCase();
    if (/permission|denied|not.?allowed/.test(message)) return 'not-allowed';
    if (/no recognizer|not available|unavailable|not supported/.test(message)) return 'service-not-allowed';
    if (/audio recording|audio capture|microphone/.test(message)) return 'audio-capture';
    if (/no speech|no match|speech timeout|didn't understand/.test(message)) return 'no-speech';
    if (/network|timeout/.test(message)) return 'network';
    if (/not available|unavailable|not supported|no recognizer/.test(message)) return 'service-not-allowed';
    return 'unknown';
  }

  function makeSpeechResult(transcript) {
    const alternative = { transcript, confidence: 1 };
    const result = [alternative];
    result.isFinal = true;
    return { resultIndex: 0, results: [result] };
  }

  class JarvisCapacitorSpeechRecognition {
    constructor() {
      this.lang = 'en-US';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.onstart = null;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
      this._active = false;
      this._ended = true;
      this._cancelled = false;
      this._stopRequested = false;
      this._startNotified = false;
    }

    start() {
      if (this._active) {
        const error = new Error('Android speech recognition is already active.');
        error.name = 'InvalidStateError';
        throw error;
      }
      this._active = true;
      this._ended = false;
      this._cancelled = false;
      this._stopRequested = false;
      this._startNotified = false;
      void this._recognizeOnce();
    }

    async _recognizeOnce() {
      try {
        const availability = await SpeechRecognition.available();
        if (!availability?.available) {
          const unavailable = new Error('Android speech recognition service is not available.');
          unavailable.code = 'service-not-allowed';
          throw unavailable;
        }

        let permission = await SpeechRecognition.checkPermissions();
        if (permission?.speechRecognition !== 'granted') {
          permission = await SpeechRecognition.requestPermissions();
        }
        if (permission?.speechRecognition !== 'granted') {
          const denied = new Error('Android microphone permission was denied.');
          denied.code = 'not-allowed';
          throw denied;
        }

        if (!this._active || this._cancelled || this._stopRequested) {
          this._finish();
          return;
        }

        const startPromise = SpeechRecognition.start({
          language: this.lang || 'en-US',
          maxResults: Math.min(5, Math.max(1, Number(this.maxAlternatives) || 1)),
          partialResults: false,
          popup: false
        });
        this._notifyStart();
        const response = await startPromise;

        if (!this._active || this._cancelled) {
          this._finish();
          return;
        }

        const transcript = Array.isArray(response?.matches)
          ? response.matches.find((match) => typeof match === 'string' && match.trim())?.trim()
          : '';
        if (transcript) this.onresult?.(makeSpeechResult(transcript));
        else this.onerror?.({ error: 'no-speech' });
        this._finish();
      } catch (error) {
        if (!this._active || this._cancelled) {
          this._finish();
          return;
        }
        this.onerror?.({ error: speechErrorCode(error) });
        this._finish();
      }
    }

    _notifyStart() {
      if (!this._active || this._startNotified) return;
      this._startNotified = true;
      this.onstart?.();
    }

    _finish() {
      if (this._ended) return;
      this._ended = true;
      this._active = false;
      this._stopRequested = false;
      this.onend?.();
    }

    stop() {
      if (!this._active || this._stopRequested) return;
      this._stopRequested = true;
      void SpeechRecognition.stop().catch((error) => {
        if (!this._cancelled) this.onerror?.({ error: speechErrorCode(error) });
        this._finish();
      });
    }

    abort() {
      if (!this._active || this._stopRequested) return;
      this._cancelled = true;
      this._stopRequested = true;
      void SpeechRecognition.stop().catch(() => this._finish());
    }
  }

  window.SpeechRecognition = JarvisCapacitorSpeechRecognition;
}
