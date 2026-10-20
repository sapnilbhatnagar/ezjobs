// Starting points for traversing the map, by city. Coordinates are neighbourhood centres.
export interface Neighbourhood {
  name: string;
  lat: number;
  lng: number;
}
export const neighbourhoods: Record<string, Neighbourhood[]> = {
  london: [
    { name: "Shoreditch", lat: 51.5265, lng: -0.0786 },
    { name: "Old Street", lat: 51.5257, lng: -0.0875 },
    { name: "Clerkenwell", lat: 51.5246, lng: -0.105 },
    { name: "King's Cross", lat: 51.5308, lng: -0.1238 },
    { name: "Soho", lat: 51.5137, lng: -0.1366 },
    { name: "Covent Garden", lat: 51.5117, lng: -0.124 },
    { name: "Holborn", lat: 51.5174, lng: -0.12 },
    { name: "City of London", lat: 51.5155, lng: -0.0922 },
    { name: "Aldgate", lat: 51.5142, lng: -0.0755 },
    { name: "Southbank", lat: 51.5055, lng: -0.116 },
    { name: "Westminster", lat: 51.4975, lng: -0.1357 },
    { name: "Canary Wharf", lat: 51.5054, lng: -0.0235 },
    { name: "Paddington", lat: 51.5154, lng: -0.1755 },
    { name: "Camden", lat: 51.539, lng: -0.1426 },
    { name: "Hammersmith", lat: 51.4927, lng: -0.224 },
  ],
};
