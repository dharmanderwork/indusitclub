'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Expand, X } from 'lucide-react';
import {
  GALLERY_CATEGORIES,
  GALLERY_ITEMS,
  type GalleryCategoryKey,
  type GalleryItem,
} from '@/lib/site-content';

export function GalleryShowcase() {
  const [activeCategory, setActiveCategory] = useState<'all' | GalleryCategoryKey>('all');
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);

  const visibleItems =
    activeCategory === 'all'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === activeCategory);

  return (
    <div className="space-y-10">
      {/* 3 Dedicated Zone Filter Tabs */}
      <div
        role="tablist"
        aria-label="Gallery zone categories"
        className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'all'}
          onClick={() => setActiveCategory('all')}
          className={`h-10 rounded-[10px] px-4 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            activeCategory === 'all'
              ? 'bg-[#F5B800] text-[#09090B]'
              : 'bg-[#141418] text-[#B3B3B8] border border-white/[0.09] hover:text-white hover:border-[#F5B800]/40'
          }`}
        >
          All zones ({GALLERY_ITEMS.length})
        </button>

        {GALLERY_CATEGORIES.map((cat) => {
          const count = GALLERY_ITEMS.filter((item) => item.category === cat.key).length;
          const active = activeCategory === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveCategory(cat.key)}
              className={`h-10 rounded-[10px] px-4 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#F5B800] text-[#09090B]'
                  : 'bg-[#141418] text-[#B3B3B8] border border-white/[0.09] hover:text-white hover:border-[#F5B800]/40'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Zone Summary Row (exact 3 requested zones) */}
      {activeCategory === 'all' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {GALLERY_CATEGORIES.map((cat, idx) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className="group flex flex-col text-left site-card site-card-hover rounded-[14px] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800]"
            >
              <div className="relative aspect-[4/3] w-full shrink-0 bg-gradient-to-br from-[#1C1910] to-[#09090B] overflow-hidden">
                <Image
                  src={cat.coverSrc}
                  alt={cat.coverAlt}
                  fill
                  priority={idx === 0}
                  sizes="(max-width: 768px) 100vw, 33vw"
                  referrerPolicy="no-referrer"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="text-[12px] text-[#F5B800] font-medium tabular-nums">
                    0{idx + 1} · Space
                  </p>
                  <p className="site-display text-[26px] font-bold leading-[1.08] text-white mt-0.5">
                    {cat.label}
                  </p>
                </div>
              </div>
              <p className="px-4 py-3.5 text-[13px] text-[#A3A3AA]">{cat.tagline}</p>
            </button>
          ))}
        </div>
      )}

      {/* Photo Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleItems.map((item) => (
          <figure
            key={item.id}
            className="site-card site-card-hover rounded-[14px] overflow-hidden flex flex-col"
          >
            <button
              type="button"
              onClick={() => setSelectedItem(item)}
              aria-label={`Inspect ${item.title}`}
              className="group relative aspect-[4/3] w-full bg-gradient-to-br from-[#1C1910] to-[#09090B] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800]"
            >
              <Image
                src={item.src}
                alt={item.alt}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                referrerPolicy="no-referrer"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity" />
              <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-[8px] bg-black/65 text-[#F5F5F4] opacity-0 group-hover:opacity-100 transition-opacity">
                <Expand className="h-4 w-4" />
              </span>
            </button>
            <figcaption className="p-4 space-y-1">
              <p className="text-[12px] text-[#F5B800] font-medium">{item.categoryLabel}</p>
              <h3 className="site-display text-[22px] font-bold leading-[1.15] text-[#F5F5F4]">
                {item.title}
              </h3>
              <p className="text-[13px] leading-[1.5] text-[#A3A3AA]">{item.caption}</p>
            </figcaption>
          </figure>
        ))}
      </div>

      {/* Lightbox Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedItem.title}
          onClick={() => setSelectedItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl site-card rounded-[16px] overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08]">
              <div>
                <p className="text-[12px] text-[#F5B800] font-medium">
                  {selectedItem.categoryLabel}
                </p>
                <p className="site-display text-[24px] font-bold leading-none text-[#F5F5F4] mt-0.5">
                  {selectedItem.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close image preview"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] site-outline-btn"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative aspect-[16/10] w-full bg-[#09090B]">
              <Image
                src={selectedItem.src}
                alt={selectedItem.alt}
                fill
                sizes="(max-width: 1024px) 100vw, 896px"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
            <p className="px-5 py-3.5 text-[14px] text-[#B3B3B8]">{selectedItem.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}
