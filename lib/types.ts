import type { IsoDate } from "./dates";

export type TransitMode = "Flight" | "Ferry" | "Van" | "Train" | "Bus" | "Taxi";
export const TRANSIT_MODES: TransitMode[] = ["Flight", "Ferry", "Van", "Train", "Bus", "Taxi"];

export interface Trip {
  id: string;
  name: string;
  countryCode: string;
  startDate: IsoDate;
  endDate: IsoDate;
  timezone: string;
  /** Where you fly from and back to. Gives the trip's first and last legs a home. */
  originCity?: string;
  /** Who is travelling, so boarding passes and seats can carry a name. */
  travellers?: string[];
}

/** A place you sleep. The anchor everything else resolves against. */
export interface Stay {
  id: string;
  kind: "stay";
  placeName: string;
  arriveDate: IsoDate;
  departDate: IsoDate;
  hotelName?: string;
  hotelPlaceId?: string;
  lat?: number;
  lng?: number;
  /** Roman-script address, for you. */
  addressLatin?: string;
  /** Local-script address, for showing a driver. The most-used field in the app. */
  addressLocal?: string;
  confirmationCode?: string;
  /** International format, so it dials from a roaming handset. */
  phone?: string;
  /** Free text: directions the map doesn't know, host instructions, door codes. */
  notes?: string;
}

/**
 * One leg of a journey between two stays. A single crossing can take several:
 * a ferry to the mainland, then a van onward. Each carries its own booking.
 */
export interface Hop {
  id: string;
  mode?: TransitMode;
  /** Airline, ferry operator, bus company. */
  carrier?: string;
  /** Flight or service number — 6E1049. */
  reference?: string;
  /** Booking reference. A PNR on a flight; what a check-in desk asks for. */
  bookingRef?: string;
  /** Airport, pier, station or pick-up point. */
  fromPoint?: string;
  toPoint?: string;
  /** Local wall-clock times, "HH:MM". Not instants — no timezone conversion. */
  departTime?: string;
  arriveTime?: string;
  isBooked: boolean;
  notes?: string;
  /** Airport terminals, when the airport has more than one. */
  fromTerminal?: string;
  toTerminal?: string;
  /** Known on the day. */
  gate?: string;
  /** Free text: "12A, 12B, 12C, 12D". */
  seat?: string;
  /** Free text: "20 kg checked, 7 kg cabin" — what gets argued about at the counter. */
  baggage?: string;
  /** The airline's check-in or manage-booking page. */
  manageUrl?: string;
  /** The ferry, bus or van operator's number, for a call or WhatsApp. */
  operatorPhone?: string;
}

/** What a file attached to a hop is. */
/** What a hop's documents can be. */
export type HopDocKind = "eticket" | "boarding" | "ticket";
/** What the trip's own documents can be — a stay's booking included. */
export type TripDocKind = "passport" | "visa" | "arrival" | "insurance" | "licence" | "booking" | "other";
export type DocKind = HopDocKind | TripDocKind;

/**
 * An uploaded file. It belongs to exactly one of: a hop (an e-ticket, a
 * boarding pass), a stay (its booking confirmation) or the trip (a passport,
 * the arrival card) — the last when neither id is set.
 */
export interface TripDoc {
  id: string;
  tripId: string;
  /** The transit hop it belongs to, for a ticket or a pass. */
  hopId?: string;
  /** The stay it belongs to, for a booking confirmation. */
  stayId?: string;
  /** What the file is, when the kind alone doesn't say: "Scooter rental agreement". */
  label?: string;
  kind: DocKind;
  /** Whose it is, for a boarding pass. */
  traveller?: string;
  /** Where the file lives in storage. */
  path: string;
  fileName: string;
  mime: string;
  size: number;
  createdAt: string;
}

/** Movement between two stays, made of one or more hops. */
export interface Transit {
  id: string;
  kind: "transit";
  fromPlace: string;
  toPlace: string;
  travelDate: IsoDate;
  hops: Hop[];
}

export type Segment = Stay | Transit;

/** Field names change with the mode — an airline is not a ferry operator. */
export const HOP_LABELS: Record<TransitMode, {
  carrier: string; reference: string; bookingRef: string; from: string; to: string;
}> = {
  Flight: { carrier: "Airline",  reference: "Flight number",  bookingRef: "PNR",         from: "From airport", to: "To airport" },
  Ferry:  { carrier: "Operator", reference: "Service",        bookingRef: "Booking ref", from: "From pier",    to: "To pier" },
  Train:  { carrier: "Operator", reference: "Train number",   bookingRef: "Booking ref", from: "From station", to: "To station" },
  Bus:    { carrier: "Operator", reference: "Service",        bookingRef: "Booking ref", from: "From stop",    to: "To stop" },
  Van:    { carrier: "Operator", reference: "Service",        bookingRef: "Booking ref", from: "Pick-up",      to: "Drop-off" },
  Taxi:   { carrier: "Company",  reference: "Service",        bookingRef: "Booking ref", from: "Pick-up",      to: "Drop-off" },
};

/** A moment in a place's week, on its own wall clock. Day 0 is Sunday, as Google counts. */
export interface WeekTime {
  day: number;
  hour: number;
  minute: number;
}

/** One stretch of opening. No close means open around the clock. */
export interface OpenPeriod {
  open: WeekTime;
  close?: WeekTime;
}

/**
 * A place's regular weekly hours, from Google. No periods means Google was
 * asked and had none — kept as an answer, so the app doesn't ask again.
 */
export interface OpeningHours {
  periods: OpenPeriod[];
}

/** A hotel result from Places, or a plain name when Places isn't configured. */
export interface PlaceResult {
  placeId?: string;
  name: string;
  addressLatin?: string;
  addressLocal?: string;
  lat?: number;
  lng?: number;
  phone?: string;
  /** Asked for when saving a place, never for a hotel. */
  hours?: OpeningHours;
}

/** Destinations offered in the place picker. Free text is always allowed. */
export const SUGGESTED_PLACES: { name: string; region: string; lat: number; lng: number }[] = [
  { name: "Bangkok",      region: "Bangkok",                  lat: 13.7563, lng: 100.5018 },
  { name: "Phuket",       region: "Phuket Province",          lat:  7.8804, lng:  98.3923 },
  { name: "Koh Phangan",  region: "Surat Thani Province",     lat:  9.7500, lng: 100.0136 },
  { name: "Koh Samui",    region: "Surat Thani Province",     lat:  9.5120, lng: 100.0136 },
  { name: "Surat Thani",  region: "Surat Thani Province",     lat:  9.1382, lng:  99.3215 },
  { name: "Koh Phi Phi",  region: "Krabi Province",           lat:  7.7407, lng:  98.7784 },
  { name: "Krabi",        region: "Krabi Province",           lat:  8.0863, lng:  98.9063 },
  { name: "Koh Tao",      region: "Surat Thani Province",     lat: 10.0956, lng:  99.8403 },
  { name: "Koh Lanta",    region: "Krabi Province",           lat:  7.6167, lng:  99.0500 },
  { name: "Pattaya",      region: "Chonburi Province",        lat: 12.9236, lng: 100.8825 },
  { name: "Hua Hin",      region: "Prachuap Khiri Khan",      lat: 12.5684, lng:  99.9577 },
  { name: "Chiang Mai",   region: "Chiang Mai Province",      lat: 18.7883, lng:  98.9853 },
  { name: "Chiang Rai",   region: "Chiang Rai Province",      lat: 19.9105, lng:  99.8406 },
  { name: "Ayutthaya",    region: "Phra Nakhon Si Ayutthaya", lat: 14.3532, lng: 100.5689 },
  { name: "Kanchanaburi", region: "Kanchanaburi Province",    lat: 14.0227, lng:  99.5328 },
];

/**
 * What a saved place is: the icon on its row, the filter it sits under, and
 * the only structure it carries. Six, each answering a question you'd ask
 * standing somewhere: where do I eat, what do I see, where do we go tonight,
 * what have we booked to do, which beach, where do I shop.
 *
 * There were eight. Café merged into Food & drink, Museum into Sights, and
 * Bar into Entertainment — see OLD_CATEGORIES in lib/saves.ts, which moves
 * anything stored before the change.
 */
export type SaveCategory =
  | "food" | "sights" | "entertainment" | "activity" | "outdoors" | "shopping";

/** In this order everywhere: the picker, the filter chips. */
export const SAVE_CATEGORIES: { key: SaveCategory; label: string }[] = [
  { key: "food",          label: "Food & drink" },
  { key: "sights",        label: "Sights" },
  { key: "entertainment", label: "Entertainment" },
  { key: "activity",      label: "Activities" },
  { key: "outdoors",      label: "Outdoors" },
  { key: "shopping",      label: "Shopping" },
];

export const SAVE_CATEGORY_LABEL: Record<SaveCategory, string> =
  Object.fromEntries(SAVE_CATEGORIES.map((c) => [c.key, c.label])) as Record<SaveCategory, string>;

/**
 * Somewhere you want to go, or something you want to do. It belongs to a
 * place — never to a date — so it shows on every day you're in that place.
 * An experience is the same row with no location.
 */
export interface SavedPlace {
  id: string;
  tripId: string;
  /** The place it belongs to: a stay's placeName. */
  area: string;
  name: string;
  category?: SaveCategory;
  /** Why you saved it: which dish, which plan, who told you. */
  note?: string;
  /** What Google knows, when it knows anything. */
  placeId?: string;
  addressLatin?: string;
  lat?: number;
  lng?: number;
  /** Google's weekly hours. Absent means never asked; no periods means Google had none. */
  hours?: OpeningHours;
  /** When you went. Absent means still to go. */
  visitedAt?: string;
  createdAt: string;
}

/**
 * Cash, spent somewhere on the trip. Cards go into the group's bill-splitting
 * app on their own; cash is what nobody remembers. A spend is logged in
 * seconds and handed to that app later, in one entry per payer.
 */
export interface CashSpend {
  id: string;
  tripId: string;
  /** In the currency's units: 800 is ฿800. */
  amount: number;
  /** ISO 4217, from the trip's country: "THB". */
  currency: string;
  /** What it was, if you said: "Entry", "Buckets". */
  what?: string;
  /** A traveller's name, or "" on a trip with nobody named. */
  paidBy: string;
  /** Who it was for, by name. Absent means everyone on the trip. */
  forWhom?: string[];
  /** When it was spent. */
  at: string;
  /** When it went into the bill-splitting app. Absent means not yet. */
  enteredAt?: string;
  createdAt: string;
}
