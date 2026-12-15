/** Static city markers matching packages/db seed — no DB round-trip in Phase 3. */
export type CityMarker = {
  slug: string;
  name: string;
  countryCode: string;
  lat: number;
  lng: number;
};

export const CITY_MARKERS: CityMarker[] = [
  { slug: "karachi", name: "Karachi", countryCode: "PK", lat: 24.8607, lng: 67.0011 },
  { slug: "lahore", name: "Lahore", countryCode: "PK", lat: 31.5204, lng: 74.3587 },
  { slug: "london", name: "London", countryCode: "GB", lat: 51.5074, lng: -0.1278 },
  { slug: "new-york", name: "New York", countryCode: "US", lat: 40.7128, lng: -74.006 },
  { slug: "tokyo", name: "Tokyo", countryCode: "JP", lat: 35.6762, lng: 139.6503 },
  { slug: "sao-paulo", name: "São Paulo", countryCode: "BR", lat: -23.5505, lng: -46.6333 },
  { slug: "lagos", name: "Lagos", countryCode: "NG", lat: 6.5244, lng: 3.3792 },
  { slug: "dubai", name: "Dubai", countryCode: "AE", lat: 25.2048, lng: 55.2708 },
];
