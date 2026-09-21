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
  /** Free text: directions the map doesn't know, host instructions, door codes. */
  notes?: string;
}

/** Movement between two stays. Created automatically, filled in later. */
export interface Transit {
  id: string;
  kind: "transit";
  fromPlace: string;
  toPlace: string;
  travelDate: IsoDate;
  mode?: TransitMode;
  isBooked: boolean;
}

export type Segment = Stay | Transit;

/** A hotel result from Places, or a plain name when Places isn't configured. */
export interface PlaceResult {
  placeId?: string;
  name: string;
  addressLatin?: string;
  addressLocal?: string;
  lat?: number;
  lng?: number;
}

/** Destinations offered in the place picker. Free text is always allowed. */
export const SUGGESTED_PLACES: { name: string; region: string }[] = [
  { name: "Bangkok",      region: "Bangkok" },
  { name: "Phuket",       region: "Phuket Province" },
  { name: "Koh Phangan",  region: "Surat Thani Province" },
  { name: "Koh Samui",    region: "Surat Thani Province" },
  { name: "Surat Thani",  region: "Surat Thani Province" },
  { name: "Koh Phi Phi",  region: "Krabi Province" },
  { name: "Krabi",        region: "Krabi Province" },
  { name: "Koh Tao",      region: "Surat Thani Province" },
  { name: "Koh Lanta",    region: "Krabi Province" },
  { name: "Pattaya",      region: "Chonburi Province" },
  { name: "Hua Hin",      region: "Prachuap Khiri Khan" },
  { name: "Chiang Mai",   region: "Chiang Mai Province" },
  { name: "Chiang Rai",   region: "Chiang Rai Province" },
  { name: "Ayutthaya",    region: "Phra Nakhon Si Ayutthaya" },
  { name: "Kanchanaburi", region: "Kanchanaburi Province" },
];
