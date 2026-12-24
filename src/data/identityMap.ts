/** Cities that send sign-ins on the Home map. Their names are in each language file. */
export const MAP_CITIES = [
  { id: 'sf', lat: 37.8, lon: -122.4 },
  { id: 'sp', lat: -23.5, lon: -46.6 },
  { id: 'am', lat: 52.4, lon: 4.9 },
  { id: 'mb', lat: 19.1, lon: 72.9 },
  { id: 'tk', lat: 35.7, lon: 139.7 },
  { id: 'sy', lat: -33.9, lon: 151.2 },
] as const;

export type MapCityId = (typeof MAP_CITIES)[number]['id'];

/** Name on the badge the sign-ins arrive at. The same in every language. */
export const MAP_TARGET = 'Identity Platform';
