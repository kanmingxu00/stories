import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { patientFetch } from '@/api/supabase';

import { forgetAfter, forgetRequests, forgetTraces } from './diskTraces';

/**
 * Supabase client for the app. Configured from EXPO_PUBLIC_* env vars (see
 * .env.example). The publishable key is safe to ship; all authority lives in
 * the database's API functions.
 */

// E2E runs set the E2E_* pair (never present in .env files), because Expo's
// dev bundle re-applies .env.local over ordinary env vars.
const url = process.env.EXPO_PUBLIC_E2E_SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_E2E_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. See .env.example.');
}

// Before the first request: see diskTraces.ts for why the order matters.
forgetTraces();

export const supabase = createClient(url, key, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: patientFetch(forgetAfter((input, init) => fetch(input, init))) },
});

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else {
    supabase.auth.stopAutoRefresh();
    forgetRequests();
  }
});
