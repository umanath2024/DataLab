-- Supabase advisor: pin search_path on remaining functions; internal helper not callable by clients.
alter function public.parse_numeric_response(text) set search_path = '';
alter function public._require_auth() set search_path = '';
alter function public.set_updated_at() set search_path = '';
revoke execute on function public._require_staff() from authenticated;
