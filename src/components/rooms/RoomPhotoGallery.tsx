import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, Pagination, A11y } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperInstance } from 'swiper';
import type { RoomPhoto } from '../../types';
import { cn } from '../../lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';

const FALLBACK = 'https://placehold.co/800x600/1e3a5f/d4a853?text=Помещение';

interface RoomPhotoGalleryProps {
  photos?: RoomPhoto[];
  alt: string;
  variant?: 'card' | 'detail';
  linkTo?: string;
  className?: string;
}

export function RoomPhotoGallery({
  photos = [],
  alt,
  variant = 'detail',
  linkTo,
  className,
}: RoomPhotoGalleryProps) {
  const urls = photos.map((photo) => photo.url).filter(Boolean);
  const slides = urls.length > 0 ? urls : [FALLBACK];
  const hasMany = slides.length > 1;
  const isCard = variant === 'card';
  const prevRef = React.useRef<HTMLButtonElement>(null);
  const nextRef = React.useRef<HTMLButtonElement>(null);

  const image = (url: string, index: number) => (
    <img
      src={url}
      alt={slides.length > 1 ? `${alt} — фото ${index + 1}` : alt}
      className={cn(
        'w-full h-full object-cover',
        isCard && 'transition-transform duration-700 ease-out group-hover:scale-105',
      )}
      draggable={false}
    />
  );

  return (
    <div
      className={cn(
        'room-photo-gallery relative overflow-hidden bg-gradient-to-br from-[#1e3a5f] to-[#0f1729]',
        isCard ? 'aspect-[4/3]' : 'aspect-[16/10] rounded-2xl shadow-xl shadow-[#0f1729]/10',
        className,
      )}
    >
      <Swiper
        modules={[Navigation, Pagination, A11y]}
        slidesPerView={1}
        spaceBetween={0}
        loop={hasMany}
        speed={450}
        pagination={hasMany ? { clickable: true } : false}
        navigation={hasMany ? { prevEl: prevRef.current, nextEl: nextRef.current } : false}
        onBeforeInit={(swiper: SwiperInstance) => {
          if (!hasMany) return;
          const navigation = swiper.params.navigation;
          if (navigation && typeof navigation !== 'boolean') {
            navigation.prevEl = prevRef.current;
            navigation.nextEl = nextRef.current;
          }
        }}
        className="h-full w-full"
      >
        {slides.map((url, index) => (
          <SwiperSlide key={`${url}-${index}`} className="!h-full">
            {linkTo ? (
              <Link to={linkTo} className="block h-full w-full" tabIndex={-1}>
                {image(url, index)}
              </Link>
            ) : (
              image(url, index)
            )}
          </SwiperSlide>
        ))}
      </Swiper>

      {!isCard && (
        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[#0f1729]/40 via-transparent to-transparent" />
      )}

      {hasMany && (
        <>
          <button
            ref={prevRef}
            type="button"
            aria-label="Предыдущее фото"
            className={cn(
              'room-gallery-nav absolute left-2 top-1/2 z-[2] -translate-y-1/2 flex items-center justify-center rounded-full bg-white/90 text-[#0f1729] shadow-md backdrop-blur-sm transition hover:bg-white',
              isCard ? 'h-7 w-7 opacity-0 group-hover:opacity-100' : 'h-9 w-9',
            )}
            onClick={(event) => event.stopPropagation()}
          >
            <ChevronLeft className={isCard ? 'w-4 h-4' : 'w-5 h-5'} />
          </button>
          <button
            ref={nextRef}
            type="button"
            aria-label="Следующее фото"
            className={cn(
              'room-gallery-nav absolute right-2 top-1/2 z-[2] -translate-y-1/2 flex items-center justify-center rounded-full bg-white/90 text-[#0f1729] shadow-md backdrop-blur-sm transition hover:bg-white',
              isCard ? 'h-7 w-7 opacity-0 group-hover:opacity-100' : 'h-9 w-9',
            )}
            onClick={(event) => event.stopPropagation()}
          >
            <ChevronRight className={isCard ? 'w-4 h-4' : 'w-5 h-5'} />
          </button>
        </>
      )}
    </div>
  );
}
