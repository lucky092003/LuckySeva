// Local, bundled photos (src/assets/services/<category-slug>.jpg) so the cards
// never break when a third-party host changes or goes down.
const SERVICE_PHOTOS = import.meta.glob('@/assets/services/*.jpg', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export const serviceImage = (slug: string) => {
  const key = Object.keys(SERVICE_PHOTOS).find((path) => path.endsWith(`/${slug}.jpg`));
  return key ? SERVICE_PHOTOS[key] : undefined;
};
