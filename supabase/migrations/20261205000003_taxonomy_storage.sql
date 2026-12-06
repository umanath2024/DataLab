-- Topics & skills (mirrors TOPICS in packages/shared). New topics can be added
-- with plain inserts; the learning engine reads them dynamically.
insert into public.topics(slug, name, description, sort_order) values
  ('tables', 'Tables and Data Interpretation', 'Read frequency and two-way tables and combine them with passage evidence.', 1),
  ('bar-charts', 'Bar Charts', 'Compare categories and read grouped bars accurately.', 2),
  ('line-graphs', 'Line Graphs', 'Track change over time and interpret rates of change.', 3),
  ('scatterplots', 'Scatterplots', 'Describe associations, lines of best fit and outliers.', 4),
  ('ratios', 'Ratios and Proportions', 'Set up ratios, rates and unit conversions from data.', 5),
  ('percentages', 'Percentages and Quantitative Comparisons', 'Percent change, percent of a total and comparisons.', 6),
  ('statistics', 'Statistical Reasoning', 'Mean, median, spread and comparing distributions.', 7),
  ('probability', 'Sampling and Probability', 'Conditional probability and what samples can tell us.', 8),
  ('claims-evidence', 'Statistical Claims and Evidence', 'Judge whether data supports a claim.', 9)
on conflict (slug) do nothing;

insert into public.skills(topic_id, slug, name)
select t.id, s.slug, s.name from (values
  ('tables', 'read-tables', 'Reading two-way and frequency tables'),
  ('tables', 'combine-passage-table', 'Combining passage and table evidence'),
  ('bar-charts', 'compare-bars', 'Comparing categories'),
  ('bar-charts', 'grouped-bars', 'Reading grouped bars'),
  ('line-graphs', 'rate-of-change', 'Rate of change'),
  ('line-graphs', 'trend-reading', 'Identifying trends'),
  ('scatterplots', 'line-of-best-fit', 'Line of best fit'),
  ('scatterplots', 'association', 'Association and outliers'),
  ('ratios', 'ratios', 'Ratios and rates'),
  ('ratios', 'unit-conversion', 'Unit rates and conversion'),
  ('percentages', 'percent-change', 'Percent change'),
  ('percentages', 'percent-of-total', 'Percent of a total'),
  ('statistics', 'center-spread', 'Mean, median and spread'),
  ('statistics', 'distributions', 'Comparing distributions'),
  ('probability', 'conditional-probability', 'Conditional probability'),
  ('probability', 'sampling', 'Sampling and inference'),
  ('claims-evidence', 'evaluate-claims', 'Evaluating claims'),
  ('claims-evidence', 'causation', 'Correlation vs causation')
) as s(topic, slug, name) join public.topics t on t.slug = s.topic
on conflict (slug) do nothing;

-- Private bucket for administrator reference images: 5 MB, images only.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('reference-images', 'reference-images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "staff read reference images" on storage.objects for select to authenticated
  using (bucket_id = 'reference-images' and public.is_staff());
create policy "staff upload reference images" on storage.objects for insert to authenticated
  with check (bucket_id = 'reference-images' and public.is_staff()
              and lower(storage.extension(name)) in ('png', 'jpg', 'jpeg', 'webp'));
create policy "staff update reference images" on storage.objects for update to authenticated
  using (bucket_id = 'reference-images' and public.is_staff());
create policy "admin delete reference images" on storage.objects for delete to authenticated
  using (bucket_id = 'reference-images' and public.has_role('admin'));

grant execute on function public.is_staff(), public.has_role(text), public.has_premium() to authenticated;
