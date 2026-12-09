-- ============================================================
-- 0009_prep_base.sql
-- The prep schema is reserved for DSA / Aptitude / Contests.
-- Its ~40 tables are generated from the Edumind source schema in a
-- later migration (column-for-column port, remapped to core.accounts).
-- This file intentionally contains no table definitions yet.
-- ============================================================

begin;

comment on schema prep is 'Self-paced skill building: DSA, aptitude, contests (tables ported from Edumind)';

commit;
