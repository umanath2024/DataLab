-- Pin search_path on the three small helper functions added in phases 1, 3 and 5 (Supabase linter 0011).
alter function public._proficiency_label(bigint, numeric, jsonb) set search_path = public;
alter function public._target_difficulty(numeric, jsonb) set search_path = public;
alter function public._min_cell() set search_path = public;
