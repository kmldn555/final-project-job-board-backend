export const extractCloudinaryPublicId = (
  url: string | null | undefined,
): string | null => {
  if (!url || !url.includes("res.cloudinary.com")) {
    return null;
  }

  const withoutQuery = url.split("?")[0];
  const match = withoutQuery.match(/\/upload\/(?:v\d+\/)?(.+)$/);

  if (!match?.[1]) {
    return null;
  }

  const publicId = match[1].replace(/\.[^./]+$/, "");

  return publicId.length > 0 ? publicId : null;
};
