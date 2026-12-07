-- SQLite: run via sqlite3 data/app.sqlite < benchmarks/query-plan.sql
-- Run after applying schema migration and loading representative synthetic data.
-- An equality predicate is indexable; '%substring%' LIKE search is not necessarily indexable.
EXPLAIN QUERY PLAN SELECT id FROM businesses WHERE "normalizedEmail" = 'info@example.test';
EXPLAIN QUERY PLAN SELECT id FROM businesses WHERE "normalizedPhone" = '5555550100';
EXPLAIN QUERY PLAN SELECT "businessId" FROM business_contacts WHERE kind = 'email' AND "normalizedValue" = 'info@example.test';
