const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

const TOKEN_KEY = 'gr_access_token';
const REFRESH_TOKEN_KEY = 'gr_refresh_token';
let refreshInFlight = null;

export function getAccessToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAccessToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

function getRefreshToken() {
  try {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthTokens(authData) {
  const session = authData?.session || authData;
  if (session?.access_token) setAccessToken(session.access_token);
  if (session?.refresh_token) {
    try {
      sessionStorage.setItem(REFRESH_TOKEN_KEY, session.refresh_token);
    } catch {
      // ignore
    }
  }
}

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

async function parseResponse(res) {
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function refreshSupabaseAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      const data = await parseResponse(res);
      if (!res.ok) {
        setAccessToken('');
        const message = data?.error_description || data?.msg || data?.message || 'Session refresh failed';
        throw new Error(message);
      }
      if (!data?.access_token) {
        setAccessToken('');
        throw new Error('Supabase did not return a refreshed access token.');
      }
      setAuthTokens(data);
      return data.access_token;
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

async function apiRequest(path, options = {}, canRefresh = true) {
  const { token: requestedToken, ...requestOptions } = options;
  const token = requestedToken ?? getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...requestOptions,
    headers,
  });

  if (res.status === 401 && canRefresh && token && getRefreshToken()) {
    const refreshedToken = await refreshSupabaseAccessToken();
    return apiRequest(path, { ...requestOptions, headers: options.headers, token: refreshedToken }, false);
  }

  const data = await parseResponse(res);
  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && (data.detail || data.message || data.error_description)) ||
      `Request failed (${res.status})`;
    const err = new Error(typeof message === 'string' ? message : JSON.stringify(message));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/* ---- Supabase Auth REST helpers ---- */

export async function supabaseSignInWithPassword({ email, phone, password }) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase Auth is not configured (VITE_SUPABASE_ANON_KEY missing).');
  }
  const body = email ? { email, password } : { phone, password };
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await parseResponse(res);
  if (!res.ok) {
    const msg = data?.error_description || data?.msg || data?.message || 'Sign in failed';
    throw new Error(msg);
  }
  return data;
}

export async function supabaseGetUser(token = getAccessToken()) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase Auth is not configured (VITE_SUPABASE_ANON_KEY missing).');
  }
  if (!token) throw new Error('No access token available.');

  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await parseResponse(res);
  if (!res.ok) {
    throw new Error(data?.msg || data?.message || 'Could not load authenticated user');
  }
  return data;
}

export async function supabaseSignUp({ email, phone, password, data }) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase Auth is not configured (VITE_SUPABASE_ANON_KEY missing).');
  }

  const redirectTo = (import.meta.env.VITE_SUPABASE_EMAIL_REDIRECT_TO || '').trim()
    || (typeof window !== 'undefined' ? `${window.location.origin}/login` : '');
  const body = email
    ? { email, password, data, ...(redirectTo ? { redirect_to: redirectTo } : {}) }
    : { phone, password, data, ...(redirectTo ? { redirect_to: redirectTo } : {}) };
  const signupUrl = redirectTo
    ? `${SUPABASE_URL}/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`
    : `${SUPABASE_URL}/auth/v1/signup`;
  const res = await fetch(signupUrl, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const responseData = await parseResponse(res);
  if (!res.ok) {
    const msg = responseData?.error_description || responseData?.msg || responseData?.message || 'Sign up failed';
    throw new Error(msg);
  }
  const identities = responseData?.user?.identities ?? responseData?.identities;
  if (Array.isArray(identities) && identities.length === 0) {
    throw new Error('An account with this email already exists.');
  }
  return responseData;
}

export async function supabaseUpdatePassword({ password, token = getAccessToken() }) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase Auth is not configured (VITE_SUPABASE_ANON_KEY missing).');
  }
  if (!token) {
    throw new Error('You must be signed in to change your password.');
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password }),
  });
  const data = await parseResponse(res);
  if (!res.ok) {
    const msg = data?.error_description || data?.msg || data?.message || 'Password update failed';
    throw new Error(msg);
  }
  return data;
}

/* ---- Backend Users API ---- */

export const usersApi = {
  registerCitizen(payload, token) {
    return apiRequest('/api/users/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      token,
    });
  },
  getMe(token) {
    return apiRequest('/api/users/me', { token });
  },
  updateMe(payload) {
    return apiRequest('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};

/* ---- Backend Citizen API ---- */

export const citizenApi = {
  previewRequest({ message, audioFile, inputType }) {
    const form = new FormData();
    if (audioFile) {
      form.append('audio', audioFile, audioFile.name || 'voice-note');
    }
    if (message) {
      form.append('message', message);
    }
    if (inputType) form.append('input_type', inputType);
    return apiRequest('/api/citizen/request/preview', {
      method: 'POST',
      body: form,
    });
  },
  getRequests() {
    return apiRequest('/api/citizen/request');
  },
  getRequest(requestId) {
    return apiRequest(`/api/citizen/request/${requestId}`);
  },
  createRequest({ message, audioFile, inputType }) {
    const form = new FormData();
    if (audioFile) {
      form.append('audio', audioFile, audioFile.name || 'voice-note.webm');
    }
    if (message) {
      form.append('message', message);
    }
    if (inputType) form.append('input_type', inputType);
    return apiRequest('/api/citizen/request', {
      method: 'POST',
      body: form,
    });
  },
  deleteRequest(requestId) {
    return apiRequest(`/api/citizen/request/${requestId}`, {
      method: 'DELETE',
    });
  },
  getAnnouncements() {
    return apiRequest('/api/citizen/announcements');
  },
  markAnnouncementRead(announcementId) {
    return apiRequest(`/api/citizen/announcements/${announcementId}/read`, {
      method: 'PATCH',
    });
  },
  submitFeedback({ eventId, rating, comment }) {
    return apiRequest('/api/citizen/feedback', {
      method: 'POST',
      body: JSON.stringify({ event_id: eventId, rating, comment }),
    });
  },
};

/* ---- Backend Admin API ---- */

export const adminApi = {
  createEvent(payload) {
    return apiRequest('/api/admin/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getEvents() {
    return apiRequest('/api/admin/events');
  },
  getServices() {
    return apiRequest('/api/admin/services');
  },
  getEvent(eventId) {
    return apiRequest(`/api/admin/events/${eventId}`);
  },
  deleteEvent(eventId) {
    return apiRequest(`/api/admin/events/${eventId}`, {
      method: 'DELETE',
    });
  },
  getRequests() {
    return apiRequest('/api/admin/requests');
  },
  getFeedback() {
    return apiRequest('/api/admin/feedback');
  },
  getRequest(requestId) {
    return apiRequest(`/api/admin/requests/${requestId}`);
  },
  getAllServiceAvailability() {
    return apiRequest('/api/admin/services/availability');
  },
  getEventAvailability(eventId) {
    return apiRequest(`/api/admin/events/${eventId}/availability`);
  },
};

/* ---- Backend Service Officer API ---- */

export const serviceApi = {
  getEvents() {
    return apiRequest('/api/service/events');
  },
  getRequests(district) {
    const query = district ? `?district=${encodeURIComponent(district)}` : '';
    return apiRequest(`/api/service/requests${query}`);
  },
  summarizeRequests(district) {
    const query = district ? `?district=${encodeURIComponent(district)}` : '';
    return apiRequest(`/api/service/requests/summary${query}`, {
      method: 'POST',
    });
  },
  getEvent(eventId) {
    return apiRequest(`/api/service/events/${eventId}`);
  },
  acceptEvent(eventId) {
    return apiRequest(`/api/service/events/${eventId}/accept`, {
      method: 'POST',
    });
  },
  rejectEvent(eventId) {
    return apiRequest(`/api/service/events/${eventId}/reject`, {
      method: 'POST',
    });
  },
  getAnnouncements() {
    return apiRequest('/api/service/announcements');
  },
  getAnnouncement(announcementId) {
    return apiRequest(`/api/service/announcements/${announcementId}`);
  },
  getAvailability() {
    return apiRequest('/api/service/availability');
  },
  setAvailability(slots) {
    return apiRequest('/api/service/availability', {
      method: 'POST',
      body: JSON.stringify({ availability: slots }),
    });
  },
  replaceAvailabilityCalendar(availability) {
    return apiRequest('/api/service/availability', {
      method: 'PUT',
      body: JSON.stringify({ availability }),
    });
  },
};
