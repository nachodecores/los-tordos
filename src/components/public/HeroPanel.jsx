"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { heroPhotos, heroSlideshow } from "@/lib/public-site/config.mjs";
import {heroPhotoStyle} from "@/lib/public-site/hero-photo.mjs";

function subscribeMotion(callback) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function subscribeVisibility(callback) {
  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
}
function documentVisible() {
  return document.visibilityState !== "hidden";
}

export default function HeroPanel() {
  const section = useRef(null);
  const [slide, setSlide] = useState({ active: 0, previous: null });
  const [ready, setReady] = useState({});
  const [visible, setVisible] = useState(true);
  const reduced = useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
  const tabVisible = useSyncExternalStore(subscribeVisibility, documentVisible, () => true);
  const multiple = heroPhotos.length > 1;
  const next = (slide.active + 1) % heroPhotos.length;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.5);
    }, { threshold: [0, 0.5] });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!multiple || reduced || !visible || !tabVisible || !ready[slide.active] || !ready[next]) return;
    const timer = setTimeout(() => {
      setSlide(current => ({ active: (current.active + 1) % heroPhotos.length, previous: current.active }));
    }, heroSlideshow.intervalMs);
    return () => clearTimeout(timer);
  }, [multiple, reduced, visible, tabVisible, ready, slide.active, next]);

  useEffect(() => {
    if (slide.previous === null) return;
    const timer = setTimeout(() => {
      setSlide(current => ({ ...current, previous: null }));
    }, heroSlideshow.crossfadeMs);
    return () => clearTimeout(timer);
  }, [slide.previous]);

  return <section
    id="inicio"
    ref={section}
    className="public-panel public-hero"
    aria-label="Inicio"
    data-hero-active={slide.active}
    style={{ "--public-hero-fade": heroSlideshow.crossfadeMs + "ms" }}
  >
    <h1 className="public-sr-only">Los Tordos. Tenés queso.</h1>
    <svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}>
      <defs>{heroPhotos.map(photo => {
        const amount = photo.sharpness ?? 0;
        return <filter key={photo.id} id={'hero-sharp-'+photo.id} colorInterpolationFilters="sRGB">
          <feConvolveMatrix order="3" kernelMatrix={`0 ${-amount} 0 ${-amount} ${1+4*amount} ${-amount} 0 ${-amount} 0`} preserveAlpha="true" edgeMode="duplicate"/>
        </filter>;
      })}</defs>
    </svg>
    <div className="public-photo-frame public-hero-frame">
      {heroPhotos.map((photo, index) => <div
        key={photo.id}
        className={"public-hero-slide" + (index === slide.active ? " is-active" : index === slide.previous ? " is-previous" : "")}
        aria-hidden={index !== slide.active}
        style={heroPhotoStyle(photo)}
      >
        <Image
          src={photo.image}
          alt={photo.alt}
          fill
          sizes="100vw"
          preload={index === 0}
          className="public-hero-photo"
          onLoad={() => setReady(current => current[index] ? current : { ...current, [index]: true })}
        />
      </div>)}
    </div>
  </section>;
}
