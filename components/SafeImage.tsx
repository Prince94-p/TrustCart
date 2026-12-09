"use client";

import Image, { ImageProps } from "next/image";
import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { useBackendStatus } from "./BackendWakeupModal";

type SafeImageProps = Omit<ImageProps, "onError" | "onLoad"> & {
  fallbackClassName?: string;
};

export default function SafeImage({
  src,
  alt,
  className = "",
  fallbackClassName = "",
  ...rest
}: SafeImageProps) {
  const { isReady, isWaking } = useBackendStatus();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  // Automatically retry failed images once the backend finishes waking up
  useEffect(() => {
    if (isReady && failed) {
      setFailed(false);
      setLoaded(false);
      setRetryKey((k) => k + 1);
    }
  }, [isReady, failed]);

  if (failed && !isWaking) {
    return (
      <div
        className={`flex items-center justify-center bg-neutral-100 text-neutral-400 w-full h-full ${fallbackClassName}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff size={22} />
      </div>
    );
  }

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-neutral-200/70 animate-pulse"
        />
      )}
      <Image
        key={retryKey}
        src={src}
        alt={alt}
        unoptimized
        className={`${className} ${loaded ? "opacity-100" : "opacity-0"} transition-opacity duration-300`}
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true);
          setLoaded(false);
        }}
        {...rest}
      />
    </>
  );
}
