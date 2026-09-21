-- Booking reference for a transit hop — a PNR on a flight.
--
-- Distinct from `reference`, which holds the flight or service number. At a
-- check-in desk you are asked for the PNR, not the flight number.

alter table segments add column if not exists booking_ref text;
