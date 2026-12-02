import { isSupabaseConfigured, supabase } from './supabaseClient';

const TOKEN_STORAGE_KEY = 'cbdr_auth_token';

const COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function localFetch(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export const api = {
  getBackendMode() {
    return isSupabaseConfigured ? 'supabase' : 'local';
  },

  subscribeRealtime(onEvent) {
    if (isSupabaseConfigured && supabase) {
      const channel = supabase
        .channel('blood-registry-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'donors' }, () => onEvent('donor_updated'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'emergency_requests' }, () => onEvent('request_updated'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'request_responses' }, () => onEvent('request_updated'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => onEvent('notification_created'))
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    const source = new EventSource('/api/events');
    const handler = (event) => {
      try {
        onEvent(event.type, JSON.parse(event.data));
      } catch {
        onEvent(event.type, {});
      }
    };
    source.addEventListener('donor_updated', handler);
    source.addEventListener('request_updated', handler);
    source.addEventListener('notification_created', handler);
    source.addEventListener('notification_updated', handler);
    return () => source.close();
  },

  async getStats() {
    if (isSupabaseConfigured && supabase) {
      const [{ count: totalDonors }, { count: verifiedDonors }, { count: availableDonors }, { data: reqs }] = await Promise.all([
        supabase.from('public_donors_view').select('*', { count: 'exact', head: true }),
        supabase.from('public_donors_view').select('*', { count: 'exact', head: true }).eq('verified', true),
        supabase.from('public_donors_view').select('*', { count: 'exact', head: true }).eq('availability_status', 'Available'),
        supabase.from('emergency_requests').select('status'),
      ]);
      const allReqs = reqs || [];
      return {
        totalDonors: totalDonors || 0,
        verifiedDonors: verifiedDonors || 0,
        availableDonors: availableDonors || 0,
        totalRequests: allReqs.length,
        activeRequests: allReqs.filter((r) => r.status === 'active').length,
        completedRequests: allReqs.filter((r) => r.status !== 'active').length,
      };
    }
    return localFetch('/api/stats');
  },

  auth: {
    async login(email, password) {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message);
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();
        return {
          user: {
            id: data.user.id,
            email: data.user.email,
            full_name: profile?.full_name || data.user.user_metadata?.full_name || email,
            role: profile?.role || data.user.user_metadata?.role || 'requester',
          },
          token: data.session?.access_token || '',
        };
      }
      const res = await localFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.token);
      return res;
    },

    async register({ full_name, email, password, role }) {
      if (isSupabaseConfigured && supabase) {
        const safeRole = role === 'donor' ? 'donor' : 'requester';
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name, role: safeRole } },
        });
        if (error) throw new Error(error.message);
        if (data.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            full_name,
            email,
            role: safeRole,
          });
        }
        return {
          user: { id: data.user?.id, full_name, email, role: safeRole },
          token: data.session?.access_token || '',
        };
      }
      const res = await localFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ full_name, email, password, role }),
      });
      setStoredToken(res.token);
      return res;
    },

    async me() {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const user = sessionData?.session?.user;
        if (!user) return { user: null };
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        return {
          user: {
            id: user.id,
            email: user.email,
            full_name: profile?.full_name || user.user_metadata?.full_name || user.email,
            role: profile?.role || 'requester',
          },
        };
      }
      if (!getStoredToken()) return { user: null };
      return localFetch('/api/auth/me');
    },

    async logout() {
      if (isSupabaseConfigured && supabase) {
        await supabase.auth.signOut();
      }
      setStoredToken('');
    },
  },

  donors: {
    async list(filters = {}) {
      if (isSupabaseConfigured && supabase) {
        let query = supabase.from('public_donors_view').select('*').order('verified', { ascending: false }).order('created_at', { ascending: false });
        if (filters.blood_group) {
          if (filters.include_compatible) {
            query = query.in('blood_group', COMPATIBLE_DONORS[filters.blood_group] || [filters.blood_group]);
          } else {
            query = query.eq('blood_group', filters.blood_group);
          }
        }
        if (filters.state) query = query.ilike('state', `%${filters.state}%`);
        if (filters.district) query = query.ilike('district', `%${filters.district}%`);
        if (filters.city) query = query.ilike('city', `%${filters.city}%`);
        if (filters.pincode) query = query.ilike('pincode', `%${filters.pincode}%`);
        if (filters.availability) query = query.eq('availability_status', filters.availability);
        if (filters.verified_only) query = query.eq('verified', true);
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        return { donors: data || [] };
      }
      const params = new URLSearchParams();
      for (const [key, val] of Object.entries(filters)) {
        if (val !== undefined && val !== '' && val !== false) {
          params.set(key, String(val));
        }
      }
      return localFetch(`/api/donors?${params.toString()}`);
    },

    async getMine() {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id;
        if (!uid) return { donors: [] };
        const { data, error } = await supabase.from('donors').select('*').eq('user_id', uid);
        if (error) throw new Error(error.message);
        return { donors: data || [] };
      }
      return localFetch('/api/donors/me');
    },

    async getContact(donorId) {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('donors')
          .select('id, full_name, mobile, email, address, city, district, state, pincode, verified, availability_status')
          .eq('id', donorId)
          .single();
        if (error) throw new Error(error.message);
        return {
          contact: {
            ...data,
            location: `${data.city}, ${data.district}, ${data.state} - ${data.pincode}`,
          },
        };
      }
      return localFetch(`/api/donors/${donorId}/contact`);
    },

    async register(payload) {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id || null;
        const { data, error } = await supabase
          .from('donors')
          .insert({
            user_id: uid,
            ...payload,
            last_donation_date: payload.last_donation_date || null,
            verified: false,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { donor: data, message: 'Donor registration saved! Status is Pending Verification.' };
      }
      return localFetch('/api/donors', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    async update(id, updates) {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('donors')
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { donor: data };
      }
      return localFetch(`/api/donors/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    },

    async remove(id) {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.from('donors').delete().eq('id', id);
        if (error) throw new Error(error.message);
        return { ok: true, id };
      }
      return localFetch(`/api/donors/${id}`, { method: 'DELETE' });
    },

    async getPreferences() {
      if (isSupabaseConfigured && supabase) {
        return api.donors.getMine();
      }
      return localFetch('/api/donors/preferences');
    },

    async updatePreferences(id, payload) {
      if (isSupabaseConfigured && supabase) {
        return api.donors.update(id, payload);
      }
      return localFetch(`/api/donors/${id}/preferences`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
  },

  notifications: {
    async list(filters = {}) {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id;
        if (!uid) return { notifications: [], unreadCount: 0 };
        const { data: myDonors } = await supabase.from('donors').select('id').eq('user_id', uid);
        const donorIds = (myDonors || []).map((d) => d.id);
        if (donorIds.length === 0) return { notifications: [], unreadCount: 0 };
        let query = supabase
          .from('notifications')
          .select('*, emergency_requests(required_blood_group, hospital_name, city, district, state, urgency, units_needed, status)')
          .in('donor_id', donorIds)
          .order('created_at', { ascending: false });
        if (!filters.include_all_types) {
          query = query.eq('notification_type', 'in_app');
        }
        if (filters.unread_only) {
          query = query.eq('is_read', false);
        }
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        const mapped = (data || []).map((n) => ({
          ...n,
          blood_group: n.emergency_requests?.required_blood_group,
          hospital_name: n.emergency_requests?.hospital_name,
          city: n.emergency_requests?.city,
          district: n.emergency_requests?.district,
          urgency: n.emergency_requests?.urgency,
          units_needed: n.emergency_requests?.units_needed,
          request_status: n.emergency_requests?.status,
        }));
        return {
          notifications: mapped,
          unreadCount: mapped.filter((n) => n.notification_type === 'in_app' && !n.is_read).length,
        };
      }
      const params = new URLSearchParams();
      if (filters.unread_only) params.set('unread_only', 'true');
      if (filters.include_all_types) params.set('include_all_types', 'true');
      return localFetch(`/api/notifications?${params.toString()}`);
    },

    async markRead(id) {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
        if (error) throw new Error(error.message);
        return { ok: true, id, is_read: true };
      }
      return localFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    },

    async markAllRead() {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id;
        if (!uid) return { ok: true, updated: 0 };
        const { data: myDonors } = await supabase.from('donors').select('id').eq('user_id', uid);
        const donorIds = (myDonors || []).map((d) => d.id);
        if (donorIds.length === 0) return { ok: true, updated: 0 };
        const { error } = await supabase.from('notifications').update({ is_read: true }).in('donor_id', donorIds);
        if (error) throw new Error(error.message);
        return { ok: true };
      }
      return localFetch('/api/notifications/read-all', { method: 'PATCH' });
    },
  },

  requests: {
    async list(filters = {}) {
      if (isSupabaseConfigured && supabase) {
        let query = supabase
          .from('emergency_requests')
          .select('*, request_responses(*)')
          .order('created_at', { ascending: false });
        if (filters.status) query = query.eq('status', filters.status);
        if (filters.blood_group) query = query.eq('required_blood_group', filters.blood_group);
        if (filters.urgency) query = query.eq('urgency', filters.urgency);
        if (filters.city) query = query.ilike('city', `%${filters.city}%`);
        if (filters.district) query = query.ilike('district', `%${filters.district}%`);
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id;
        return {
          requests: (data || []).map((r) => ({
            ...r,
            responses: r.request_responses || [],
            response_count: (r.request_responses || []).length,
            can_manage: Boolean(uid && r.requester_id === uid),
          })),
        };
      }
      const params = new URLSearchParams();
      for (const [key, val] of Object.entries(filters)) {
        if (val !== undefined && val !== '') params.set(key, String(val));
      }
      return localFetch(`/api/requests?${params.toString()}`);
    },

    async create(payload) {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id || null;
        const { data, error } = await supabase
          .from('emergency_requests')
          .insert({ requester_id: uid, ...payload, status: 'active' })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { request: data, message: 'Emergency request published successfully.' };
      }
      return localFetch('/api/requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    async update(id, updates) {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('emergency_requests')
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { request: data };
      }
      return localFetch(`/api/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    },

    async remove(id) {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.from('emergency_requests').delete().eq('id', id);
        if (error) throw new Error(error.message);
        return { ok: true, id };
      }
      return localFetch(`/api/requests/${id}`, { method: 'DELETE' });
    },

    async respond(id, payload) {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData?.session?.user?.id;
        if (!uid) throw new Error('Please sign in to respond to an emergency request.');
        const { data, error } = await supabase
          .from('request_responses')
          .insert({ request_id: id, donor_user_id: uid, ...payload })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return { response: data };
      }
      return localFetch(`/api/requests/${id}/respond`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
  },

  admin: {
    async getOverview() {
      if (isSupabaseConfigured && supabase) {
        const [{ data: donors }, { data: requests }, { data: messages }] = await Promise.all([
          supabase.from('donors').select('*').order('created_at', { ascending: false }),
          supabase.from('emergency_requests').select('*').order('created_at', { ascending: false }),
          supabase.from('contact_messages').select('*').order('created_at', { ascending: false }),
        ]);
        const stats = await api.getStats();
        return {
          stats,
          donors: donors || [],
          requests: requests || [],
          messages: messages || [],
          duplicateDonorIds: [],
        };
      }
      return localFetch('/api/admin/overview');
    },
  },

  contact: {
    async submit(payload) {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.from('contact_messages').insert(payload);
        if (error) throw new Error(error.message);
        return { ok: true, message: 'Thank you! Your message has been received.' };
      }
      return localFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
  },
};
