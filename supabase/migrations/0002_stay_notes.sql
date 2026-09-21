-- Notes attached to a stay.
--
-- The thing Google Maps cannot tell you: "the taxi drops you at the junction,
-- then it's 200m up the dirt track past the blue gate." Usually written by the
-- host in a chat message and otherwise lost.

alter table segments add column if not exists notes text;
