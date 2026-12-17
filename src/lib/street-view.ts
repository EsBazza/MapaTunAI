/**
 * Link to Google Street View at a point, through Google's documented Maps URLs
 * (https://developers.google.com/maps/documentation/urls/get-started#street-view-action):
 * free, no key, and it opens the Google Maps app on phones. Google shows the
 * nearest panorama it has, which can be some way off or years old, so the page
 * says so next to the link.
 */
export function streetViewUrl(lat: number, lng: number): string {
  const point = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(point)}`;
}
