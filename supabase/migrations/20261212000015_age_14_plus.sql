-- SAT DataLab is for students aged 14 and over. Replace the under-13 and 13–15 ranges with 14–15.
-- Data-safe: any 13_15 value becomes 14_15 and any under_13 value is cleared before the new check applies.
update public.student_profiles set age_range = '14_15' where age_range = '13_15';
update public.student_profiles set age_range = null where age_range = 'under_13';
alter table public.student_profiles drop constraint if exists student_profiles_age_range_check;
alter table public.student_profiles add constraint student_profiles_age_range_check
  check (age_range in ('14_15','16_17','18_plus','prefer_not'));
