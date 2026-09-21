-- Where the trip starts and ends.
--
-- Legs are derived between consecutive stays, so the flights at either end —
-- home to the first stay, last stay back home — had nowhere to live. Giving the
-- trip an origin makes both fall out of the same rule.

alter table trips add column if not exists origin_city text;
