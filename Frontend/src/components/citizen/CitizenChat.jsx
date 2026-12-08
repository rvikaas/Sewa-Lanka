import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { M3, renderChatText } from '../../i18n/messages';
import { fmt } from '../../utils/helpers';
import PageHeader from '../common/PageHeader';

export default function CitizenChat({ citizen }) {
  const {
    state,
    apiMode,
    backendData,
    lang,
    activeCampaignOf,
    getNoticeText,
    submitCitizenRequest,
    pendingActions,
    showToast,
    t,
  } = useApp();

  const [chat, setChat] = useState([]);
  const [pend, setPend] = useState([]);
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [classificationPreview, setClassificationPreview] = useState(null);
  const sending = Boolean(pendingActions.citizenRequest);

  const msgsRef = useRef(null);
  const mrRef = useRef(null);
  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const voiceUsedRef = useRef(false);
  const stopRecordingRef = useRef(null);

  const baseMessages = useMemo(() => {
    if (apiMode) {
      const anns = backendData.announcements || [];
      const base = [
        {
          f: 'ai',
          t: t('Describe your request in text or record a voice note.'),
        },
      ];
      anns.forEach((a) => base.push({ f: 'ai', t: a.content }));
      return base;
    }
    const m = M3[lang] || M3.en;
    const camp = activeCampaignOf(citizen.city);
    const base = [
      {
        f: 'ai',
        t: camp
          ? m.camp(citizen.city, camp.deadline ? fmt(camp.deadline) : '')
          : m.nocamp(citizen.city),
      },
    ];
    state.events
      .filter((e) => e.city === citizen.city && e.status === 'Confirmed')
      .forEach((e) => base.push({ f: 'ai', t: getNoticeText(e, lang) }));
    return base;
  }, [activeCampaignOf, apiMode, backendData.announcements, citizen.city, getNoticeText, lang, state.events, t]);

  const allMessages = useMemo(() => baseMessages.concat(chat), [baseMessages, chat]);

  useEffect(() => {
    if (msgsRef.current) {
      msgsRef.current.scrollTop = msgsRef.current.scrollHeight;
    }
  }, [allMessages.length]);

  const handleSend = async () => {
    if (sending) return;
    msgsRef.current?.querySelectorAll('audio').forEach((audio) => audio.pause());

    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        recRef.current = null;
      }
    }

    let files = pend;
    if (mrRef.current) {
      const recorder = mrRef.current;
      const recordedFile = await new Promise((resolve) => {
        stopRecordingRef.current = resolve;
        if (recorder.state !== 'inactive') recorder.stop();
      });
      if (recordedFile) files = [...files, recordedFile];
    }

    const trimmed = text.trim();
    const hasAudio = files.some((f) => f.type?.startsWith('audio/') && f.file?.size > 0);

    if (!trimmed && !hasAudio) {
      showToast('Enter text or record a voice note.');
      return;
    }

    if (apiMode) {
      const res = await submitCitizenRequest({
        citizen,
        text: trimmed,
        files,
        voiceUsed: voiceUsedRef.current,
      });
      if (res?.error) {
        const message = res.error === 'Could not identify a suitable service for this request - Gemini service error'
          ? 'Please type your request or try again in a few minutes.'
          : 'Please try again in a few minutes.';
        setChat((prev) => [
          ...prev,
          { f: 'ai', t: t(message) },
        ]);
        return;
      }
      if (!res) return;

      setChat((prev) => [...prev, { f: 'u', t: trimmed, files }]);
      setPend([]);
      setText('');
      setClassificationPreview({
        request_text: res.request?.request_text || trimmed,
        input_language: res.request?.input_language,
        service_name: res.request?.assigned_service_name || res.deptName,
      });
      voiceUsedRef.current = false;
      return;
    }

    if (!apiMode) {
      setChat((prev) => [...prev, { f: 'u', t: trimmed, files }]);
      setPend([]);
      setText('');
      const res = await submitCitizenRequest({ citizen, text: trimmed, files, voiceUsed: voiceUsedRef.current });
      if (res) {
        setChat((prev) => [...prev, { f: 'ai', k: 'ok', a: [res.word, res.deptName, res.city || '-', res.sent] }]);
      }
      voiceUsedRef.current = false;
      return;
    }
  };

  const handleMic = () => {
    if (mrRef.current || recRef.current) {
      try {
        recRef.current && recRef.current.stop();
      } catch {
        // ignore
      }
      if (mrRef.current && mrRef.current.state !== 'inactive') {
        mrRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices || !window.MediaRecorder) {
      showToast('Voice recording is not supported in this browser. You can type instead.');
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        chunksRef.current = [];
        const mimeType =
          (window.MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus') && 'audio/webm;codecs=opus') ||
          (window.MediaRecorder.isTypeSupported?.('audio/mp4') && 'audio/mp4') ||
          '';
        const mr = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
        mrRef.current = mr;

        mr.ondataavailable = (e) => {
          if (e.data?.size > 0) chunksRef.current.push(e.data);
        };
        mr.onstop = () => {
          const actualMimeType = mr.mimeType || mimeType || 'audio/webm';
          const extension = actualMimeType.includes('mp4') ? 'm4a' : 'webm';
          const blob = new Blob(chunksRef.current, { type: actualMimeType });
          if (blob.size <= 0) {
            showToast('No audio was recorded. Please try again or type manually.');
            stream.getTracks().forEach((track) => track.stop());
            mrRef.current = null;
            setRecording(false);
            stopRecordingRef.current?.(null);
            stopRecordingRef.current = null;
            return;
          }
          if (blob.size > 20 * 1024 * 1024) {
            showToast('Recorded audio exceeds 20 MB. Please re-record a shorter message.');
            stream.getTracks().forEach((track) => track.stop());
            mrRef.current = null;
            setRecording(false);
            stopRecordingRef.current?.(null);
            stopRecordingRef.current = null;
            return;
          }
          const file = new File([blob], `voice-note.${extension}`, { type: actualMimeType });
          const recordedFile = {
            name: file.name,
            type: file.type,
            size: file.size,
            url: URL.createObjectURL(blob),
            file,
          };
          setClassificationPreview(null);
          setPend((prev) => [...prev, recordedFile]);
          stream.getTracks().forEach((track) => track.stop());
          mrRef.current = null;
          setRecording(false);
          stopRecordingRef.current?.(recordedFile);
          stopRecordingRef.current = null;
        };

        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SR) {
          const rec = new SR();
          recRef.current = rec;
          rec.lang = { si: 'si-LK', ta: 'ta-LK', en: 'en-US' }[citizen.lang || lang];
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (e) => {
            setText([...e.results].map((r) => r[0].transcript).join(' '));
          };
          rec.onend = () => {
            recRef.current = null;
          };
          try {
            rec.start();
          } catch {
            recRef.current = null;
          }
        }

        voiceUsedRef.current = true;
        mr.start();
        setRecording(true);
      })
      .catch((error) => {
        const denied = error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError';
        showToast(denied
          ? 'Microphone permission was denied. Allow access, re-record, or type manually.'
          : 'Microphone is not available. Re-record or type manually.');
      });
  };

  return (
    <>
      <PageHeader
        title="How can we help you today?"
        subtitle="Type what you need or record a voice note. We send it to the right department."
      />

      <div className="panel">
        <div className="msgs" id="msgs" ref={msgsRef} translate="no">
          {allMessages.map((msg, idx) => (
            <div key={idx} className={`b ${msg.f}`}>
              {renderChatText(msg, lang)}
              {(msg.files || [])
                .filter((f) => f.type.startsWith('audio/'))
                .map((f, fIdx) => (
                  <audio key={fIdx} src={f.url} controls />
                ))}
            </div>
          ))}
          {sending && (
            <div className="b ai">
              <span className="loading-inline"><span className="spinner small" aria-hidden="true" />{t('Submitting request...')}</span>
            </div>
          )}
        </div>

        <div id="pend">
          {pend.map((f, i) => (
            <span key={i} className="chip">
              {f.name}{' '}
              <button
                type="button"
                className="lk"
                style={{ display: 'inline', padding: '0 0 0 4px', color: 'inherit' }}
                onClick={() => {
                  setClassificationPreview(null);
                  setPend((prev) => prev.filter((_, idx) => idx !== i));
                }}
                aria-label="Remove"
              >
                {'\u2715'}
              </button>
            </span>
          ))}
        </div>

        {classificationPreview && (
          <div className="panel" style={{ marginBottom: '10px' }}>
            <b>{t('Classification preview')}</b>
            <p style={{ margin: '6px 0' }}>
              {t('Transcript')}: {classificationPreview.request_text || '-'}
            </p>
            <p style={{ margin: '6px 0' }}>
              {t('Detected language')}: {t(classificationPreview.input_language === 'si' ? 'Sinhala' : classificationPreview.input_language === 'ta' ? 'Tamil' : classificationPreview.input_language === 'en' ? 'English' : classificationPreview.input_language || 'Other')}
            </p>
            <p style={{ margin: '6px 0' }}>
              {t('Matched service')}: {classificationPreview.service_name || t('No matching service')}
            </p>
            {pend.filter((f) => f.type.startsWith('audio/')).map((f, idx) => (
              <audio key={idx} src={f.url} controls style={{ display: 'block', width: '100%', marginTop: '6px' }} />
            ))}
          </div>
        )}

        <div className="comp">
          <button
            type="button"
            className={`ib ${recording ? 'rec' : ''}`}
            id="micb"
            onClick={handleMic}
            aria-label={t('Record voice')}
            disabled={sending}
          >
            {'\ud83c\udfa4'}
          </button>
          <input
            id="ci"
            placeholder={t('Describe what you need here...')}
            value={text}
            disabled={sending}
            onChange={(e) => {
              setClassificationPreview(null);
              setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend();
            }}
          />
          <button type="button" className="btn p" onClick={handleSend} disabled={sending}>
            {sending ? <span className="loading-inline"><span className="spinner small" aria-hidden="true" />{t('Sending...')}</span> : t('Send')}
          </button>
        </div>
      </div>

      <p style={{ fontSize: '12.5px', color: 'var(--mut)' }}>
        {t('AI can make mistakes. Please verify important information with the relevant government service.')}
      </p>
    </>
  );
}
