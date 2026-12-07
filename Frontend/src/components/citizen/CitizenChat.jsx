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
  const [eventIdInput, setEventIdInput] = useState('');
  const [recording, setRecording] = useState(false);
  const sending = Boolean(pendingActions.citizenRequest);

  const msgsRef = useRef(null);
  const fileInputRef = useRef(null);
  const mrRef = useRef(null);
  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const voiceUsedRef = useRef(false);

  const baseMessages = useMemo(() => {
    if (apiMode) {
      const anns = backendData.announcements || [];
      const base = [
        {
          f: 'ai',
          t: t('Describe your request in text or record a voice note. Enter the campaign Event ID below to submit.'),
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

  const handleAddFiles = (e) => {
    const picked = [...e.target.files].map((f) => ({
      name: f.name,
      type: f.type || 'application/octet-stream',
      url: URL.createObjectURL(f),
      file: f,
    }));
    setPend((prev) => [...prev, ...picked]);
    e.target.value = '';
  };

  const handleSend = async () => {
    if (sending) return;
    const trimmed = text.trim();
    const hasAudio = pend.some((f) => f.type?.startsWith('audio/'));
    if (!trimmed && !pend.length) return;

    const files = pend;
    setPend([]);
    setChat((prev) => [...prev, { f: 'u', t: trimmed, files }]);

    if (!trimmed && !(apiMode && hasAudio)) {
      setChat((prev) => [...prev, { f: 'ai', k: 'needText', a: [] }]);
      return;
    }

    const res = await submitCitizenRequest({
      citizen,
      text: trimmed,
      files,
      voiceUsed: voiceUsedRef.current,
      eventId: eventIdInput.trim(),
    });
    if (!res) return;

    setChat((prev) => [
      ...prev,
      { f: 'ai', k: 'ok', a: [res.word, res.deptName, res.city || '-', res.sent] },
    ]);
    voiceUsedRef.current = false;
    setText('');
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
        const mr = new MediaRecorder(stream);
        mrRef.current = mr;

        mr.ondataavailable = (e) => chunksRef.current.push(e.data);
        mr.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          const file = new File([blob], 'voice-note.webm', { type: 'audio/webm' });
          setPend((prev) => [
            ...prev,
            { name: 'voice-note.webm', type: 'audio/webm', url: URL.createObjectURL(blob), file },
          ]);
          stream.getTracks().forEach((tr) => tr.stop());
          mrRef.current = null;
          setRecording(false);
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
      .catch(() => showToast('Microphone is not available. Allow access or type your request.'));
  };

  return (
    <>
      <PageHeader
        title="How can we help you today?"
        subtitle="Type what you need, attach a photo, video or document, or speak. We send it to the right department."
      />

      <div className="panel">
        {apiMode && (
          <div className="row" style={{ marginBottom: '10px' }}>
            <label htmlFor="ev_id_in" style={{ margin: 0 }}>
              {t('Campaign Event ID')}
            </label>
            <input
              id="ev_id_in"
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              value={eventIdInput}
              onChange={(e) => setEventIdInput(e.target.value)}
              style={{ flex: 1, minWidth: '220px' }}
            />
          </div>
        )}
        <div className="msgs" id="msgs" ref={msgsRef} translate="no">
          {allMessages.map((msg, idx) => (
            <div key={idx} className={`b ${msg.f}`}>
              {renderChatText(msg, lang)}
              {(msg.files || []).map((f, fIdx) =>
                f.type.startsWith('image/') ? (
                  <img key={fIdx} src={f.url} alt={f.name} />
                ) : f.type.startsWith('video/') ? (
                  <video key={fIdx} src={f.url} controls />
                ) : f.type.startsWith('audio/') ? (
                  <audio key={fIdx} src={f.url} controls />
                ) : (
                  <div key={fIdx} className="chip g">
                    {f.name}
                  </div>
                )
              )}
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
                onClick={() => setPend((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label="Remove"
              >
                {'\u2715'}
              </button>
            </span>
          ))}
        </div>

        <div className="comp">
          <button
            type="button"
            className="ib"
            onClick={() => fileInputRef.current?.click()}
            aria-label={t('Attach photo, video or document')}
            disabled={sending}
          >
            {'\ud83d\udcce'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            id="fin"
            hidden
            multiple
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
            onChange={handleAddFiles}
          />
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
            onChange={(e) => setText(e.target.value)}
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
        {t('AI answers are not official information. Please confirm with the relevant office.')}
      </p>
    </>
  );
}
