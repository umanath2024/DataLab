-- Retarget the learning taxonomy from SAT Math (Problem-Solving & Data Analysis)
-- to SAT Reading & Writing (Information and Ideas: Command of Evidence, Quantitative).
-- Topic and skill rows are updated IN PLACE so existing questions, attempts and
-- progress keep their references.
update public.topics t set slug = m.new_slug, name = m.name, description = m.description, sort_order = m.sort_order
from (values
  ('tables', 'table-statements', 'Tables: Completing a Statement', 'Use exact values from a table to complete a sentence accurately.', 1),
  ('ratios', 'table-claims', 'Tables: Supporting a Claim', 'Pick the table data that support every part of a claim.', 2),
  ('bar-charts', 'bar-graphs', 'Bar Graphs', 'Read, combine and compare bars to complete or support a text.', 3),
  ('line-graphs', 'line-graphs', 'Line Graphs', 'Describe trends over time and compare lines that cross.', 4),
  ('scatterplots', 'scatterplots', 'Scatterplots', 'Describe relationships and find the points that break a pattern.', 5),
  ('percentages', 'percentages', 'Percentages and Proportions', 'Majorities, shares of a whole, and percent change versus amount.', 6),
  ('statistics', 'hypotheses', 'Supporting and Weakening Hypotheses', 'Find the data that would support or undercut a researcher''s hypothesis.', 7),
  ('probability', 'text-and-data', 'Combining Text and Data', 'Apply definitions and context from the passage to the data.', 8),
  ('claims-evidence', 'data-traps', 'Avoiding Data Traps', 'Reject choices that are true but irrelevant, or that overgeneralize.', 9)
) as m(old_slug, new_slug, name, description, sort_order)
where t.slug = m.old_slug;

update public.skills s set slug = m.new_slug, name = m.name
from (values
  ('read-tables', 'table-locate', 'Locating values in a table'),
  ('combine-passage-table', 'table-compare', 'Comparing rows and columns'),
  ('ratios', 'claim-support', 'Choosing data that support a claim'),
  ('unit-conversion', 'claim-complete', 'Addressing every part of a claim'),
  ('compare-bars', 'bar-read', 'Reading and combining bars'),
  ('grouped-bars', 'bar-groups', 'Comparing grouped bars'),
  ('rate-of-change', 'line-trend', 'Describing trends over time'),
  ('trend-reading', 'line-compare', 'Comparing and crossing lines'),
  ('line-of-best-fit', 'scatter-relationship', 'Describing relationships'),
  ('association', 'scatter-exception', 'Spotting exceptions'),
  ('percent-of-total', 'percent-share', 'Shares of a whole and majorities'),
  ('percent-change', 'percent-change', 'Percent change versus amount of change'),
  ('center-spread', 'hypothesis-support', 'Data that support a hypothesis'),
  ('distributions', 'hypothesis-weaken', 'Data that weaken a hypothesis'),
  ('conditional-probability', 'text-condition', 'Applying a definition from the text'),
  ('sampling', 'data-illustrates', 'Data that illustrate a finding'),
  ('evaluate-claims', 'true-but-irrelevant', 'True but irrelevant choices'),
  ('causation', 'overgeneralization', 'Overgeneralizing from data')
) as m(old_slug, new_slug, name)
where s.slug = m.old_slug;
