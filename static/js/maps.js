// Addresses link to Google Maps; Apple's devices get their own maps instead.
export function appleMaps(root) {
  if (!/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) return
  for (const link of root.querySelectorAll('[data-map]')) link.href = `https://maps.apple.com/?q=${encodeURIComponent(link.dataset.map)}`
}
