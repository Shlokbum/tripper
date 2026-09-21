-- Phone number for a stay.
--
-- Auto-filled from Google where the property is listed, but editable: for a
-- guesthouse the useful number is often the host's mobile from a chat thread,
-- not the one on the public listing.
--
-- Stored in international form (+66 …) because it has to work from a roaming
-- foreign handset, where a local-format number will not dial.

alter table segments add column if not exists phone text;
