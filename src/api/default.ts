import { supabase } from '@/lib/supabase';

import { createSupabaseApi, createSupabaseAuth } from './supabase';

/** The app's real backend. Imported only by the root layout. */
export const defaultApis = { api: createSupabaseApi(supabase), auth: createSupabaseAuth(supabase) };
