import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { translateWord } from '../data/departments';
import { formatEventNotice } from '../i18n/messages';
import { translateText } from '../i18n/translations';
import {
  adminApi,
  citizenApi,
  getAccessToken,
  serviceApi,
  setAuthTokens,
  setAccessToken,
  supabaseSignInWithPassword,
  supabaseSignUp,
  usersApi,
} from '../utils/api';
import { classifyRequest } from '../utils/ai';
import { colomboIso, genPwd } from '../utils/helpers';
import { buildPlannedEvents, districtOfCity, ensureCityInDistrict, isDayAvailable } from '../utils/planning';
import { loadSession, loadState, saveSession, saveState } from '../utils/store';

const EVENT_STATUS_MAP = {
  draft: 'Proposed',
  published: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const REQUEST_STATUS_MAP = {
  pending: 'Pending',
  submitted: 'Submitted',
  assigned: 'Assigned',
  in_progress: 'In progress',
  completed: 'Completed',
  rejected: 'Rejected',
};

function toDateStr(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr).slice(0, 10);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function toTimeStr(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);
}

function mapBackendEvent(ev, districts) {
  const startDate = toDateStr(ev.start_datetime);
  const deadlineDate = toDateStr(ev.submission_deadline);
  return {
    id: ev.event_id,
    event_id: ev.event_id,
    event_name: ev.event_name,
    city: ev.target_location,
    target_location: ev.target_location,
    district: ev.target_district || districtOfCity(districts, ev.target_location),
    date: startDate || deadlineDate || '',
    start: toTimeStr(ev.start_datetime) || '09:00',
    end: toTimeStr(ev.end_datetime) || '15:00',
    venue: ev.venue || ev.venue_address || '',
    submission_deadline: ev.submission_deadline,
    start_datetime: ev.start_datetime,
    end_datetime: ev.end_datetime,
    status: EVENT_STATUS_MAP[ev.status] || ev.status,
    backendStatus: ev.status,
    schedulingStatus: ev.scheduling_status,
    serviceConfirmationStatus: ev.service_confirmation_status,
    availabilitySearchAfter: ev.availability_search_after,
    demand_analysis: ev.demand_analysis || '',
    created: ev.created_at ? new Date(ev.created_at).getTime() : Date.now(),
    depts: [],
  };
}

function mapBackendRequest(req, eventsById) {
  const ev = eventsById.get(req.event_id);
  return {
    id: req.request_id,
    request_id: req.request_id,
    cid: req.citizen_id,
    eid: req.event_id,
    city: req.citizen_location || (ev ? ev.city : ''),
    district: req.citizen_district || (ev ? ev.district : ''),
    citizenName: req.citizen_name || '',
    text: req.request_text,
    lang: req.input_language,
    serviceName: req.assigned_service_name || '',
    type: req.input_type === 'audio' ? 'voice' : 'text',
    files: [],
    word: req.input_type === 'audio' ? 'Voice' : 'Request',
    deptId: req.assigned_service_id,
    sent: true,
    status: REQUEST_STATUS_MAP[req.status] || req.status,
    backendStatus: req.status,
    t: req.submitted_at ? new Date(req.submitted_at).getTime() : Date.now(),
    submitted_at: req.submitted_at,
    completed_at: req.completed_at,
  };
}

function mapBackendFeedback(feedback) {
  return {
    id: feedback.feedback_id,
    eid: feedback.event_id,
    cid: feedback.citizen_id,
    rating: feedback.rating,
    comment: feedback.comment || '',
    t: feedback.submitted_at ? new Date(feedback.submitted_at).getTime() : Date.now(),
  };
}

const AppContext = createContext(null);

function getInitialLang() {
  try {
    return localStorage.getItem('gr_lang') || 'en';
  } catch {
    return 'en';
  }
}

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('gr_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function parseDeptHash() {
  if (typeof window === 'undefined') return null;
  return window.location.hash.startsWith('#d-') ? window.location.hash.slice(3) : null;
}

export function AppProvider({ children }) {
  const [state, setState] = useState(() => loadState());
  const [sess, setSessState] = useState(() => loadSession());
  const [lang, setLangState] = useState(() => getInitialLang());
  const [theme, setThemeState] = useState(() => getInitialTheme());
  const [noticeLang, setNoticeLang] = useState(() => getInitialLang());

  const [tabA, setTabA] = useState('sum');
  const [tabD, setTabD] = useState('ov');
  const [tabU, setTabU] = useState('chat');
  const [adminDeptId, setAdminDeptId] = useState(() => parseDeptHash());

  const [cal, setCal] = useState(() => {
    const [year, month] = colomboIso().split('-').map(Number);
    return { y: year, m: month - 1 };
  });

  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);

  const [backendData, setBackendData] = useState({
    loading: false,
    loaded: false,
    events: [],
    requests: [],
    feedback: [],
    services: [],
    announcements: [],
    availability: [],
  });
  const [pendingActions, setPendingActions] = useState({});

  const markPending = useCallback((key, pending) => {
    setPendingActions((prev) => {
      if (pending) return { ...prev, [key]: true };
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const t = useCallback((text) => translateText(text, lang), [lang]);
  const tWord = useCallback((word) => translateWord(word, lang), [lang]);

  const showToast = useCallback(
    (msg) => {
      const translated = translateText(msg, lang);
      setToastMsg(translated);
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToastMsg(''), 2200);
    },
    [lang]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('gr_theme');
      if (stored === 'dark' || stored === 'light') {
        document.documentElement.dataset.theme = stored;
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onHash = () => setAdminDeptId(parseDeptHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const updateState = useCallback((updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveState(next);
      return next;
    });
  }, []);

  const setSess = useCallback((nextSess) => {
    setSessState(nextSess);
    saveSession(nextSess);
  }, []);

  const setLang = useCallback((nextLang) => {
    setLangState(nextLang);
    setNoticeLang(nextLang);
    document.documentElement.lang = nextLang;
    try {
      localStorage.setItem('gr_lang', nextLang);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('gr_theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const calGo = useCallback((delta) => {
    if (!delta) {
      const [year, month] = colomboIso().split('-').map(Number);
      setCal({ y: year, m: month - 1 });
      return;
    }
    setCal((prev) => {
      let m = prev.m + delta;
      let y = prev.y;
      if (m > 11) {
        m = 0;
        y += 1;
      } else if (m < 0) {
        m = 11;
        y -= 1;
      }
      return { y, m };
    });
  }, []);

  const openDeptAsAdmin = useCallback((deptId) => {
    setTabD('ov');
    window.location.hash = `#d-${deptId}`;
    setAdminDeptId(deptId);
  }, []);

  const backToAdmin = useCallback(() => {
    window.location.hash = '';
    setAdminDeptId(null);
  }, []);

  const logout = useCallback(() => {
    setAccessToken('');
    setSess(null);
    setBackendData({
      loading: false,
      loaded: false,
      events: [],
      requests: [],
      feedback: [],
      services: [],
      announcements: [],
      availability: [],
    });
    setPendingActions({});
    window.location.hash = '';
    setAdminDeptId(null);
  }, [setSess]);

  const refreshBackendData = useCallback(
    async (sessionOverride) => {
      const activeSess = sessionOverride || sess;
      if (!activeSess?.api || !getAccessToken()) return;

      setBackendData((prev) => ({ ...prev, loading: true }));
      try {
        if (activeSess.role === 'admin') {
          const [rawEvents, rawRequests, rawFeedback, rawServices, rawAvail] = await Promise.all([
            adminApi.getEvents(),
            adminApi.getRequests(),
            adminApi.getFeedback(),
            adminApi.getServices(),
            adminApi.getAllServiceAvailability(),
          ]);
          const mappedServices = (rawServices || []).map((service) => ({
            id: service.service_id,
            name: service.service_name,
            active: service.is_active,
            eventIds: service.event_ids || [],
          }));
          const mappedEvents = (rawEvents || []).map((ev) => ({
            ...mapBackendEvent(ev, state.districts),
            depts: mappedServices
              .filter((service) => service.eventIds.includes(ev.event_id))
              .map((service) => ({ id: service.id })),
          }));
          const eventsById = new Map(mappedEvents.map((e) => [e.id, e]));
          const mappedReqs = (rawRequests || []).map((r) => mapBackendRequest(r, eventsById));
          setBackendData({
            loading: false,
            loaded: true,
            events: mappedEvents,
            requests: mappedReqs,
            feedback: (rawFeedback || []).map(mapBackendFeedback),
            services: mappedServices,
            announcements: [],
            availability: rawAvail || [],
          });
        } else if (activeSess.role === 'dept') {
          const [rawEvents, rawRequests, rawAnnouncements, rawAvail] = await Promise.all([
            serviceApi.getEvents(),
            serviceApi.getRequests(),
            serviceApi.getAnnouncements(),
            serviceApi.getAvailability(),
          ]);
          const mappedEvents = (rawEvents || []).map((ev) => mapBackendEvent(ev, state.districts));
          const eventsById = new Map(mappedEvents.map((e) => [e.id, e]));
          const mappedReqs = (rawRequests || []).map((r) => mapBackendRequest(r, eventsById));
          setBackendData({
            loading: false,
            loaded: true,
            events: mappedEvents,
            requests: mappedReqs,
            feedback: [],
            services: [],
            announcements: rawAnnouncements || [],
            availability: rawAvail || [],
          });
        } else if (activeSess.role === 'user') {
          const [rawRequests, rawAnnouncements] = await Promise.all([
            citizenApi.getRequests(),
            citizenApi.getAnnouncements(),
          ]);
          const mappedReqs = (rawRequests || []).map((r) => mapBackendRequest(r, new Map()));
          setBackendData({
            loading: false,
            loaded: true,
            events: [],
            requests: mappedReqs,
            feedback: [],
            services: [],
            announcements: rawAnnouncements || [],
            availability: [],
          });
        }
      } catch (err) {
        setBackendData((prev) => ({ ...prev, loading: false, loaded: true }));
        showToast(err.message || 'Failed to sync with server');
      }
    },
    [sess, showToast, state.districts]
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const queryParams = new URLSearchParams(window.location.search);
      const isEmailConfirmationCallback =
        hashParams.get('access_token') ||
        hashParams.get('error') ||
        queryParams.get('code') ||
        queryParams.get('error');

      if (isEmailConfirmationCallback) {
        setAccessToken('');
        setSess(null);
        window.history.replaceState(null, '', '/login');
        return;
      }
    }

    const token = getAccessToken();
    if (!token) return;
    if (sess?.api) {
      refreshBackendData(sess);
      return;
    }

    usersApi
      .getMe(token)
      .then((user) => {
        const role =
          user.role === 'admin' ? 'admin' : user.role === 'service' ? 'dept' : 'user';
        const nextSess = { role, id: user.id, api: true, user };
        setSess(nextSess);
        refreshBackendData(nextSess);
      })
      .catch(() => {
        setAccessToken('');
      });
    // Only run on initial mount to restore an existing sign-in session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sess?.api || !['user', 'dept'].includes(sess.role)) return undefined;

    const refreshVisibleCitizen = () => {
      if (!document.hidden) refreshBackendData();
    };
    const intervalId = window.setInterval(refreshVisibleCitizen, 30000);
    window.addEventListener('focus', refreshVisibleCitizen);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshVisibleCitizen);
    };
  }, [refreshBackendData, sess]);

  const loginWithBackend = useCallback(
    async ({ email, phone, password }) => {
      try {
        const authRes = await supabaseSignInWithPassword({ email, phone, password });
        const token = authRes.access_token;
        if (!token) throw new Error('No access token returned');
        setAuthTokens(authRes);

        let user;
        try {
          user = await usersApi.getMe(token);
        } catch (err) {
          const metadata = authRes.user?.user_metadata;
          if (
            err.status !== 404 ||
            !metadata?.full_name ||
            !metadata?.phone ||
            !metadata?.location ||
            !metadata?.district
          ) {
            throw err;
          }
          user = await usersApi.registerCitizen(
            {
              full_name: metadata.full_name,
              phone: metadata.phone,
              location: metadata.location,
              district: metadata.district,
              preferred_language: metadata.preferred_language || 'en',
              is_active: true,
            },
            token
          );
        }
        const role =
          user.role === 'admin' ? 'admin' : user.role === 'service' ? 'dept' : 'user';
        const nextSess = { role, id: user.id, api: true, user };
        setSess(nextSess);
        window.location.hash = '';
        if (role === 'admin') setTabA('sum');
        else if (role === 'dept') setTabD('ov');
        else {
          setTabU('chat');
          if (user.preferred_language) setLang(user.preferred_language);
        }
        await refreshBackendData(nextSess);
        return { error: '' };
      } catch (err) {
        setAccessToken('');
        return { error: err.message || t('Sign in failed') };
      }
    },
    [refreshBackendData, setLang, setSess, t]
  );

  const registerCitizenWithBackend = useCallback(
    async ({ name, email, phone, city, district, preferredLanguage = 'en', password, confirmPassword }) => {
      const n = name.trim();
      const em = email.trim();
      const ph = phone.trim();
      const cv = city.trim();
      if (!n || !em || !cv || !district) {
        return { error: t('Enter your name, district and location.') };
      }
      if (!/^0\d{9}$/.test(ph)) return { error: t('Enter a valid 10-digit mobile number.') };
      if (password.length < 8) return { error: t('Password must be at least 8 characters.') };
      if (password !== confirmPassword) return { error: t('Passwords do not match.') };

      try {
        const profile = {
          full_name: n,
          phone: ph,
          location: cv,
          district,
          preferred_language: preferredLanguage,
        };
        const signUpRes = await supabaseSignUp({ email: em, password, data: profile });
        const token = signUpRes.access_token || signUpRes.session?.access_token;
        if (!token) {
          return {
            error: '',
            message: t('Account created. Check your email to confirm your address, then sign in.'),
          };
        }
        setAuthTokens(signUpRes);
        const user = await usersApi.registerCitizen(
          {
            ...profile,
            is_active: true,
          },
          token
        );
        const nextSess = { role: 'user', id: user.id, api: true, user };
        setSess(nextSess);
        setLang(user.preferred_language || preferredLanguage);
        setTabU('chat');
        window.location.hash = '';
        await refreshBackendData(nextSess);
        showToast('Account created.');
        return { error: '' };
      } catch (err) {
        setAccessToken('');
        return { error: err.message || t('Registration failed') };
      }
    },
    [refreshBackendData, setLang, setSess, showToast, t]
  );

  const apiMode = Boolean(sess?.api);

  const effectiveState = useMemo(() => {
    if (!apiMode) return state;
    const campaigns = backendData.events
      .filter((e) => e.backendStatus === 'draft')
      .map((e) => ({
        id: e.id,
        city: e.city,
        district: e.district,
        deadline: toDateStr(e.submission_deadline),
        created: e.created,
        status: 'Open',
      }));
    return {
      ...state,
      events: backendData.events,
      reqs: backendData.requests,
      feedback: backendData.feedback || [],
      depts: backendData.services || [],
      citizens: [],
      campaigns,
    };
  }, [apiMode, backendData.events, backendData.feedback, backendData.requests, backendData.services, state]);

  const deptById = useCallback(
    (id) => {
      if (sess?.api && sess.role === 'dept' && sess.id === id && sess.user) {
        return {
          id: sess.user.id,
          name: sess.user.full_name,
          u: sess.user.phone || sess.user.id,
          active: sess.user.is_active ?? true,
          off: [],
          email: '',
          phone: sess.user.phone || '',
        };
      }
      return state.depts.find((d) => d.id === id);
    },
    [sess, state.depts]
  );

  const deptName = useCallback(
    (id) => {
      if (!id) return '-';
      if (sess?.api && sess.role === 'dept' && sess.id === id && sess.user) {
        return sess.user.full_name;
      }
      const availMatch = backendData.availability.find((a) => a.service_id === id);
      if (availMatch?.service_name) return availMatch.service_name;
      const local = state.depts.find((d) => d.id === id);
      return local ? local.name : String(id).slice(0, 8);
    },
    [backendData.availability, sess, state.depts]
  );

  const activeCampaignOf = useCallback(
    (city) => effectiveState.campaigns.find((c) => c.city === city && c.status === 'Open'),
    [effectiveState.campaigns]
  );

  const currentCitizen = useMemo(() => {
    if (sess?.role !== 'user') return null;
    if (sess.api && sess.user) {
      return {
        id: sess.user.id,
        name: sess.user.full_name,
        phone: sess.user.phone || '',
        city: sess.user.location || '',
        district: sess.user.district || districtOfCity(state.districts, sess.user.location || ''),
        lang: sess.user.preferred_language || 'en',
        email: '',
      };
    }
    return state.citizens.find((c) => c.id === sess.id) || null;
  }, [sess, state.citizens, state.districts]);

  /* ---- Actions ---- */
  const startCampaigns = useCallback(
    async (cities, deadline, extra = {}) => {
      if (!cities.length) {
        showToast('Select at least one city.');
        return false;
      }
      if (apiMode) {
        markPending('startCampaigns', true);
        try {
          const deadlineIso = `${deadline}T${extra.deadlineTime || '23:59'}:00+05:30`;
          await Promise.all(
            cities.map((city) =>
              adminApi.createEvent({
                event_name: extra.eventName?.trim() || `${city} Mobile Service`,
                target_location: city,
                target_district: districtOfCity(state.districts, city),
                submission_deadline: deadlineIso,
                venue: extra.venue?.trim() || null,
              })
            )
          );
          await refreshBackendData();
          showToast(`Campaign started for ${cities.length} city(ies)`);
          return true;
        } catch (err) {
          showToast(err.message || 'Failed to create campaign');
          return false;
        } finally {
          markPending('startCampaigns', false);
        }
      }
      updateState((prev) => {
        const nextCampaigns = [...prev.campaigns];
        const citySet = new Set(cities);
        cities.forEach((city) => {
          if (nextCampaigns.some((c) => c.city === city && c.status === 'Open')) return;
          nextCampaigns.push({
            id: `k${Date.now()}${city}`,
            city,
            district: districtOfCity(prev.districts, city),
            deadline,
            created: Date.now(),
            status: 'Open',
          });
        });
        const nextReqs = prev.reqs.map((r) =>
          citySet.has(r.city) && !r.sent ? { ...r, sent: true } : r
        );
        return { ...prev, campaigns: nextCampaigns, reqs: nextReqs };
      });
      showToast(`Campaign started for ${cities.length} city(ies)`);
      return true;
    },
    [apiMode, markPending, refreshBackendData, showToast, state.districts, updateState]
  );

  const closeCampaign = useCallback(
    (id) => {
      updateState((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) => (c.id === id ? { ...c, status: 'Closed' } : c)),
      }));
    },
    [updateState]
  );

  const deleteEvent = useCallback(
    async (eventId) => {
      if (!apiMode) return;
      const pendingKey = `deleteEvent:${eventId}`;
      markPending(pendingKey, true);
      try {
        await adminApi.deleteEvent(eventId);
        await refreshBackendData();
        showToast('Event deleted');
      } catch (err) {
        showToast(err.message || 'Failed to delete event');
      } finally {
        markPending(pendingKey, false);
      }
    },
    [apiMode, markPending, refreshBackendData, showToast]
  );

  const toggleDeptActive = useCallback(
    (id) => {
      updateState((prev) => ({
        ...prev,
        depts: prev.depts.map((d) => (d.id === id ? { ...d, active: !d.active } : d)),
      }));
    },
    [updateState]
  );

  const removeDept = useCallback(
    (id) => {
      updateState((prev) => ({
        ...prev,
        depts: prev.depts.filter((d) => d.id !== id),
      }));
      showToast('Department removed');
    },
    [showToast, updateState]
  );

  const saveDept = useCallback(
    (id, { name, u, p }) => {
      const tn = name.trim();
      const tu = u.trim();
      const tp = p.trim();
      if (!tn || !tu || !tp) return t('Fill in the name, username and password.');
      if (tp.length !== 8) return t('Password must be exactly 8 characters.');
      if (
        tu === state.admin.u ||
        state.depts.some((x) => x.u === tu && x.id !== id) ||
        state.citizens.some((c) => c.phone === tu)
      ) {
        return t('That username is taken. Choose another.');
      }

      updateState((prev) => {
        if (id) {
          return {
            ...prev,
            depts: prev.depts.map((d) => (d.id === id ? { ...d, name: tn, u: tu, p: tp } : d)),
          };
        }
        return {
          ...prev,
          depts: [
            ...prev.depts,
            {
              id: `d_${Date.now()}`,
              name: tn,
              u: tu,
              p: tp,
              active: true,
              off: [],
              email: '',
              phone: '',
            },
          ],
        };
      });
      showToast(id ? 'Changes saved' : `Portal created for ${tn}`);
      return '';
    },
    [showToast, state.admin.u, state.citizens, state.depts, t, updateState]
  );

  const planSelectedCities = useCallback(
    (deptId, cities) => {
      if (!cities.length) {
        showToast('Select at least one city to plan.');
        return;
      }
      let resultInfo = { plannedCount: 0, skipped: [] };
      updateState((prev) => {
        const res = buildPlannedEvents(prev, deptId, cities);
        resultInfo = { plannedCount: res.plannedCount, skipped: res.skipped };
        return { ...prev, events: res.events, reqs: res.reqs };
      });
      setTabD('ev');
      if (resultInfo.skipped.length) {
        showToast(`${resultInfo.skipped[0]} already has an event`);
      } else {
        showToast(`Planned ${resultInfo.plannedCount} event(s)`);
      }
    },
    [showToast, updateState]
  );

  const updateEventField = useCallback(
    (eid, key, val) => {
      if (key === 'date') {
        const ev = state.events.find((x) => x.id === eid);
        if (
          ev &&
          !isDayAvailable(
            val,
            ev.depts.map((x) => x.id),
            state.depts,
            state.events,
            eid
          )
        ) {
          showToast('That day is a weekend, a holiday or clashes with another event.');
          return false;
        }
      }
      updateState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eid ? { ...e, [key]: val } : e)),
      }));
      return true;
    },
    [showToast, state.depts, state.events, updateState]
  );

  const updateEventOfficers = useCallback(
    (eid, deptId, key, val) => {
      const num = Math.max(0, +val || 0);
      updateState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== eid) return e;
          return {
            ...e,
            depts: e.depts.map((d) => {
              if (d.id !== deptId) return d;
              const next = { ...d, [key]: num };
              next.officers = Math.max(1, next.sinhala + next.tamil);
              return next;
            }),
          };
        }),
      }));
    },
    [updateState]
  );

  const sendEventNotice = useCallback(
    (eid) => {
      const ev = state.events.find((x) => x.id === eid);
      if (!ev || !(ev.venue || '').trim()) {
        showToast('Set the venue before sending the notice.');
        return;
      }
      updateState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eid ? { ...e, status: 'Confirmed', noticeAt: Date.now() } : e
        ),
      }));
      showToast(`Notice sent to citizens of ${ev.city}`);
    },
    [showToast, state.events, updateState]
  );

  const completeEvent = useCallback(
    (eid) => {
      updateState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eid ? { ...e, status: 'Completed' } : e)),
        reqs: prev.reqs.map((r) =>
          r.eid === eid && r.status !== 'Follow-up' ? { ...r, status: 'Completed' } : r
        ),
      }));
      showToast('Event marked completed');
    },
    [showToast, updateState]
  );

  const confirmParticipation = useCallback(
    async (eid, deptId) => {
      if (apiMode) {
        markPending(`eventAccept:${eid}`, true);
        try {
          await serviceApi.acceptEvent(eid);
          await refreshBackendData();
          showToast('Participation confirmed');
        } catch (err) {
          showToast(err.message || 'Failed to accept event');
        } finally {
          markPending(`eventAccept:${eid}`, false);
        }
        return;
      }
      updateState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eid
            ? {
                ...e,
                depts: e.depts.map((d) => (d.id === deptId ? { ...d, confirm: 'Accepted' } : d)),
              }
            : e
        ),
      }));
      showToast('Participation confirmed');
    },
    [apiMode, markPending, refreshBackendData, showToast, updateState]
  );

  const rejectParticipation = useCallback(
    async (eid) => {
      if (!apiMode) return;
      markPending(`eventReject:${eid}`, true);
      try {
        await serviceApi.rejectEvent(eid);
        await refreshBackendData();
        showToast('Event rejected and queued for rescheduling');
      } catch (err) {
        showToast(err.message || 'Failed to reject event');
      } finally {
        markPending(`eventReject:${eid}`, false);
      }
    },
    [apiMode, markPending, refreshBackendData, showToast]
  );

  const addServiceAvailability = useCallback(
    async (slots) => {
      if (!apiMode) return [];
      const dateKey = colomboIso(slots[0]?.start_datetime);
      const pendingKey = `availability:${dateKey}`;
      markPending(pendingKey, true);
      try {
        const res = await serviceApi.setAvailability(slots);
        await refreshBackendData();
        showToast('Availability saved');
        return res;
      } catch (err) {
        showToast(err.message || 'Failed to save availability');
        return null;
      } finally {
        markPending(pendingKey, false);
      }
    },
    [apiMode, markPending, refreshBackendData, showToast]
  );

  const replaceServiceAvailability = useCallback(
    async (availability) => {
      if (!apiMode) return null;
      markPending('availabilityCalendar', true);
      try {
        const res = await serviceApi.replaceAvailabilityCalendar(availability);
        await refreshBackendData();
        showToast('Availability saved');
        return res;
      } catch (err) {
        showToast(err.message || 'Failed to save availability');
        return null;
      } finally {
        markPending('availabilityCalendar', false);
      }
    },
    [apiMode, markPending, refreshBackendData, showToast]
  );

  const markAnnouncementRead = useCallback(
    async (announcementId) => {
      if (!apiMode) return false;
      const pendingKey = `announcementRead:${announcementId}`;
      markPending(pendingKey, true);
      try {
        const updated = await citizenApi.markAnnouncementRead(announcementId);
        setBackendData((prev) => ({
          ...prev,
          announcements: prev.announcements.map((announcement) =>
            announcement.announcement_id === announcementId
              ? { ...announcement, read_at: updated.read_at }
              : announcement
          ),
        }));
        return true;
      } catch (err) {
        showToast(err.message || 'Failed to mark announcement as read');
        return false;
      } finally {
        markPending(pendingKey, false);
      }
    },
    [apiMode, markPending, showToast]
  );

  const toggleUnavailableDay = useCallback(
    (deptId, dateStr) => {
      updateState((prev) => ({
        ...prev,
        depts: prev.depts.map((d) => {
          if (d.id !== deptId) return d;
          const off = [...(d.off || [])];
          const idx = off.indexOf(dateStr);
          if (idx < 0) off.push(dateStr);
          else off.splice(idx, 1);
          return { ...d, off };
        }),
      }));
    },
    [updateState]
  );

  const previewCitizenRequest = useCallback(
    async ({ text, files }) => {
      if (!apiMode) return null;
      const audioItem = (files || []).find((f) => f.file && f.type?.startsWith('audio/'));
      const trimmed = (text || '').trim();
      if (!trimmed && (!audioItem?.file || audioItem.file.size <= 0)) {
        showToast('Enter text or attach a non-empty audio file.');
        return null;
      }
      try {
        const inputType = trimmed && audioItem ? 'multimodal' : audioItem ? 'audio' : 'text';
        return await citizenApi.previewRequest({
          message: trimmed || null,
          audioFile: audioItem ? audioItem.file : null,
          inputType,
        });
      } catch (err) {
        showToast(err.message || 'Failed to classify request');
        return null;
      }
    },
    [apiMode, showToast]
  );

  const submitCitizenRequest = useCallback(
    async ({ citizen, text, files, voiceUsed }) => {
      if (apiMode) {
        const audioItem = (files || []).find((f) => f.file && f.type?.startsWith('audio/'));
        markPending('citizenRequest', true);
        try {
          const inputType = text && audioItem ? 'multimodal' : audioItem ? 'audio' : 'text';
          const created = await citizenApi.createRequest({
            message: text && !audioItem ? text : text || null,
            audioFile: audioItem ? audioItem.file : null,
            inputType,
          });
          await refreshBackendData();
          return {
            word: created.input_type === 'audio' ? 'Voice' : 'Request',
            deptName: created.assigned_service_name || deptName(created.assigned_service_id),
            city: citizen.city || '',
            sent: true,
            request: created,
          };
        } catch (err) {
          if (err.message?.includes('Gemini service error')) {
            return { error: err.message };
          }
          showToast(err.message || 'Failed to submit request');
          return null;
        } finally {
          markPending('citizenRequest', false);
        }
      }
      const c = classifyRequest(text, state.depts);
      if (!c.dept) {
        showToast('No department is available right now.');
        return null;
      }
      const hasCampaign = !!activeCampaignOf(citizen.city);
      const req = {
        id: `r${Date.now()}`,
        cid: citizen.id,
        city: citizen.city,
        text,
        lang: /[\u0D80-\u0DFF]/.test(text)
          ? 'Sinhala'
          : /[\u0B80-\u0BFF]/.test(text)
          ? 'Tamil'
          : 'English',
        type: voiceUsed || files.some((f) => f.type.startsWith('audio/')) ? 'voice' : 'text',
        files: files.map((f) => ({ name: f.name, type: f.type })),
        word: c.word,
        deptId: c.dept.id,
        conf: +c.conf.toFixed(2),
        sent: hasCampaign,
        eid: null,
        status: 'Pending',
        t: Date.now(),
      };
      updateState((prev) => ({ ...prev, reqs: [req, ...prev.reqs] }));
      return { word: c.word, deptName: c.dept.name, city: citizen.city, sent: hasCampaign };
    },
    [activeCampaignOf, apiMode, deptName, markPending, refreshBackendData, showToast, state.depts, updateState]
  );

  const deleteCitizenRequest = useCallback(
    async (requestId) => {
      if (!apiMode) return;
      const pendingKey = `deleteRequest:${requestId}`;
      markPending(pendingKey, true);
      try {
        await citizenApi.deleteRequest(requestId);
        await refreshBackendData();
        showToast('Request deleted');
      } catch (err) {
        showToast(err.message || 'Failed to delete request');
      } finally {
        markPending(pendingKey, false);
      }
    },
    [apiMode, markPending, refreshBackendData, showToast]
  );

  const submitFeedback = useCallback(
    async (eid, citizenId, rating, comment) => {
      if (apiMode) {
        const pendingKey = `feedback:${eid}`;
        markPending(pendingKey, true);
        try {
          await citizenApi.submitFeedback({ eventId: eid, rating, comment: comment.trim() });
          await refreshBackendData();
          showToast('Thank you for your feedback.');
        } catch (err) {
          showToast(err.message || 'Failed to submit feedback');
        } finally {
          markPending(pendingKey, false);
        }
        return;
      }
      updateState((prev) => ({
        ...prev,
        feedback: [
          ...prev.feedback,
          { id: `f${Date.now()}`, eid, cid: citizenId, rating, comment: comment.trim(), t: Date.now() },
        ],
      }));
      showToast('Thank you for your feedback.');
    },
    [apiMode, markPending, refreshBackendData, showToast, updateState]
  );

  const getNoticeText = useCallback(
    (event, targetLang) => formatEventNotice(event, targetLang, state.reqs, state.depts),
    [state.depts, state.reqs]
  );

  const saveProfile = useCallback(
    async (kind, payload) => {
      const { curPw, newPw } = payload;
      if (kind === 'a') {
        const u = payload.u.trim();
        if (!u) return t('Username and password cannot be empty.');
        if (state.depts.some((d) => d.u === u) || state.citizens.some((c) => c.phone === u)) {
          return t('That username is taken. Choose another.');
        }
        if (newPw) {
          if (curPw !== state.admin.p) return t('Current password is incorrect.');
          if (newPw.length < 8) return t('Password must be at least 8 characters.');
        }
        updateState((prev) => ({
          ...prev,
          admin: {
            ...prev.admin,
            u,
            email: payload.email.trim(),
            phone: payload.phone.trim(),
            p: newPw || prev.admin.p,
          },
        }));
        showToast('Profile saved.');
        return '';
      }

      if (kind === 'd') {
        const target = deptById(payload.deptId);
        if (!target) return '';
        if (newPw) {
          if (curPw !== target.p) return t('Current password is incorrect.');
          if (newPw.length < 8) return t('Password must be at least 8 characters.');
        }
        updateState((prev) => ({
          ...prev,
          depts: prev.depts.map((d) =>
            d.id === payload.deptId
              ? {
                  ...d,
                  email: payload.email.trim(),
                  phone: payload.phone.trim(),
                  p: newPw || d.p,
                }
              : d
          ),
        }));
        showToast('Profile saved.');
        return '';
      }

      const citizen = currentCitizen;
      if (!citizen) return '';
      const name = payload.name.trim();
      const city = payload.city.trim();
      const district = payload.district.trim();
      if (!name || !city || !district) return t('Enter your name, city and district.');

      if (apiMode) {
        try {
          const updatedUser = await usersApi.updateMe({
            full_name: name,
            location: city,
            district,
            preferred_language: payload.lang,
          });
          setSess({ ...sess, user: updatedUser });
          setLang(updatedUser.preferred_language || payload.lang || 'en');
          showToast('Profile saved.');
          return '';
        } catch (err) {
          return err.message || t('Failed to save profile.');
        }
      }

      if (newPw) {
        if (curPw !== citizen.p) return t('Current password is incorrect.');
        if (newPw.length < 8) return t('Password must be at least 8 characters.');
      }
      updateState((prev) => {
        const res = ensureCityInDistrict(prev.districts, district, city);
        return {
          ...prev,
          districts: res.districts,
          citizens: prev.citizens.map((c) =>
            c.id === citizen.id
              ? {
                  ...c,
                  name,
                  city: res.city,
                  district: res.district,
                  lang: payload.lang,
                  email: payload.email.trim(),
                  p: newPw || c.p,
                }
              : c
          ),
        };
      });
      showToast('Profile saved.');
      return '';
    },
    [
      apiMode,
      currentCitizen,
      deptById,
      setLang,
      setSess,
      sess,
      showToast,
      state.admin.p,
      state.citizens,
      state.depts,
      t,
      updateState,
    ]
  );

  const registerCitizen = useCallback(
    ({ name, phone, city, district, preferredLanguage, password, confirmPassword }) => {
      const n = name.trim();
      const ph = phone.trim();
      const cv = city.trim();
      if (!n || !cv || !district) return { error: t('Enter your name, district and location.') };
      if (!/^0\d{9}$/.test(ph)) return { error: t('Enter a valid 10-digit mobile number.') };
      if (
        state.citizens.some((c) => c.phone === ph) ||
        ph === state.admin.u ||
        state.depts.some((d) => d.u === ph)
      ) {
        return { error: t('That mobile number is already registered.') };
      }
      if (password.length < 8) return { error: t('Password must be at least 8 characters.') };
      if (password !== confirmPassword) return { error: t('Passwords do not match.') };

      let newCitizen = null;
      updateState((prev) => {
        const res = ensureCityInDistrict(prev.districts, district, cv);
        newCitizen = {
          id: `c${Date.now()}`,
          name: n,
          phone: ph,
          city: res.city,
          district: res.district,
          lang: preferredLanguage || lang,
          email: '',
          p: password,
        };
        return {
          ...prev,
          districts: res.districts,
          citizens: [...prev.citizens, newCitizen],
        };
      });

      setSess({ role: 'user', id: newCitizen.id });
      setLang(newCitizen.lang);
      setTabU('chat');
      window.location.hash = '';
      showToast('Account created.');
      return { error: '' };
    },
    [lang, setLang, setSess, showToast, state.admin.u, state.citizens, state.depts, t, updateState]
  );

  const value = {
    state: effectiveState,
    updateState,
    apiMode,
    backendData,
    pendingActions,
    refreshBackendData,
    loginWithBackend,
    registerCitizenWithBackend,
    sess,
    setSess,
    lang,
    setLang,
    noticeLang,
    setNoticeLang,
    theme,
    toggleTheme,
    t,
    tWord,
    toastMsg,
    showToast,
    tabA,
    setTabA,
    tabD,
    setTabD,
    tabU,
    setTabU,
    adminDeptId,
    openDeptAsAdmin,
    backToAdmin,
    logout,
    cal,
    calGo,
    deptById,
    deptName,
    activeCampaignOf,
    currentCitizen,
    genPwd,
    startCampaigns,
    closeCampaign,
    deleteEvent,
    toggleDeptActive,
    removeDept,
    saveDept,
    planSelectedCities,
    updateEventField,
    updateEventOfficers,
    sendEventNotice,
    completeEvent,
    confirmParticipation,
    rejectParticipation,
    addServiceAvailability,
    replaceServiceAvailability,
    markAnnouncementRead,
    toggleUnavailableDay,
    previewCitizenRequest,
    submitCitizenRequest,
    deleteCitizenRequest,
    submitFeedback,
    getNoticeText,
    saveProfile,
    registerCitizen,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
