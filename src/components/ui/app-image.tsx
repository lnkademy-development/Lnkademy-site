import Image from "next/image";

interface AppImageProps {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

/**
 * An image that only asks the optimizer to do work it can actually do.
 *
 * Thumbnails, avatars and logos in this app are either a same-origin path (our
 * own /api/storage/signed route) or an absolute URL somebody pasted in. The
 * first kind goes through next/image, which needs the parent to be positioned
 * (all of these call sites are). The second kind stays a plain <img>: next/image
 * refuses a host that is not in images.remotePatterns, and allowlisting every
 * host would hand the optimizer an open proxy.
 */
export function AppImage({ src, alt, className, sizes = "100vw", priority }: AppImageProps) {
  const sameOrigin = src.startsWith("/");

  if (!sameOrigin) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} className={className} loading={priority ? "eager" : "lazy"} decoding="async" />
    );
  }

  return <Image src={src} alt={alt} fill sizes={sizes} className={className} priority={priority} />;
}
