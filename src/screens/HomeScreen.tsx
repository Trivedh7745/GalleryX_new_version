import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Sparkles,
  Upload,
  Image as ImageIcon,
  Play,
  FileText,
  Shield,
  Folder,
  User,
  LogOut,
} from 'lucide-react';
import { HomeBottomNav } from '../components/home/HomeBottomNav';
import { ImportBottomSheet } from '../components/home/ImportBottomSheet';
import { AnimatedMicIcon } from '../components/common/AnimatedMicIcon';
import {
  groupItemsByImportDate,
  sortImportedItemsByCategory,
} from '../utils/importClassifier';
import type {
  HomeTabId,
  ImportedMediaItem,
  MediaCategory,
} from '../types/navigation';

interface HomeScreenProps {
  importedItems: ImportedMediaItem[];
  onImportItems: (items: ImportedMediaItem[]) => void;
  onSelectImage?: (
    media: ImportedMediaItem,
    originRect?: DOMRect | null,
    aspectRatio?: number
  ) => void;
  onSelectVideo?: (media: ImportedMediaItem) => void;
  onSignOut: () => void;
  onOpenAISearch?: () => void;
}

const CATEGORIES: {
  id: MediaCategory;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'videos', label: 'Videos', icon: Play },
  { id: 'documents', label: 'Documents', icon: FileText },
];

const EmptyGalleryIllustration: React.FC = () => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-16 h-16 text-[#A0A0A0]"
    aria-hidden="true"
  >
    {/* Back stacked frame */}
    <path d="M14 20v-4a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6h-3" />
    {/* Front photo frame */}
    <rect x="10" y="20" width="36" height="32" rx="6" />
    {/* Sun */}
    <circle cx="34" cy="30" r="3" />
    {/* Mountain horizon */}
    <path d="M12 45l9-9.5a2 2 0 0 1 2.9 0l6.1 6.5 4.2-4.2a2 2 0 0 1 2.8 0L44 45" />
  </svg>
);

function formatThumbnailDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  importedItems,
  onImportItems,
  onSelectImage,
  onSelectVideo,
  onSignOut,
  onOpenAISearch,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState<HomeTabId>('home');
  const [selectedCategory, setSelectedCategory] =
    useState<MediaCategory | null>('images');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [videoDurations, setVideoDurations] = useState<Record<string, number>>(
    {}
  );

  const handleImagePress = (
    item: ImportedMediaItem,
    containerEl: HTMLElement
  ) => {
    const imgEl = containerEl.querySelector('img');
    const rect = (imgEl || containerEl).getBoundingClientRect();
    const ar =
      imgEl && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0
        ? imgEl.naturalWidth / imgEl.naturalHeight
        : item.width && item.height
          ? item.width / item.height
          : undefined;
    onSelectImage?.(item, rect, ar);
  };

  const toggleCategory = (category: MediaCategory) => {
    setSelectedCategory((prev) => (prev === category ? null : category));
  };

  const filteredItems = useMemo(() => {
    const sorted = sortImportedItemsByCategory(importedItems);
    if (!selectedCategory) return sorted;
    return sorted.filter((item) => item.category === selectedCategory);
  }, [importedItems, selectedCategory]);

  const dateGroups = useMemo(() => {
    return groupItemsByImportDate(filteredItems).map((group) => {
      const images = group.items.filter((i) => i.category === 'images');
      const videos = group.items.filter((i) => i.category === 'videos');
      const documents = group.items.filter((i) => i.category === 'documents');
      const allBlocks: {
        category: MediaCategory;
        label: string;
        items: ImportedMediaItem[];
      }[] = [
        { category: 'images', label: 'Images', items: images },
        { category: 'videos', label: 'Videos', items: videos },
        { category: 'documents', label: 'Documents', items: documents },
      ];
      const categoryBlocks = allBlocks.filter((b) => b.items.length > 0);

      return {
        dateKey: group.dateKey,
        label: group.label,
        categoryBlocks,
      };
    });
  }, [filteredItems]);

  const renderTabPlaceholder = (
    tab: Exclude<HomeTabId, 'home'>,
    title: string,
    description: string,
    Icon: React.FC<{ className?: string; strokeWidth?: number }>
  ) => (
    <motion.section
      key={`tab-${tab}`}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="flex-1 flex flex-col items-center justify-center text-center px-6 py-8"
    >
      <div className="w-16 h-16 rounded-full border border-white/15 bg-white/[0.03] flex items-center justify-center text-[#A0A0A0]">
        <Icon className="w-7 h-7" strokeWidth={1.6} aria-hidden="true" />
      </div>
      <h2 className="mt-5 text-[18px] font-semibold text-white tracking-[-0.01em]">
        {title}
      </h2>
      <p className="mt-2 max-w-[28ch] text-[14px] leading-[1.45] text-[#A0A0A0]">
        {description}
      </p>

      {tab === 'profile' ? (
        <button
          type="button"
          onClick={onSignOut}
          className="mt-7 min-h-[48px] px-7 rounded-full border border-white/25 bg-black text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:border-white/55 hover:bg-white/[0.04] active:scale-[0.97] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="mt-7 min-h-[48px] px-7 rounded-full bg-white text-black text-sm font-semibold hover:bg-[#EAEAEA] active:scale-[0.97] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          Back to Home
        </button>
      )}
    </motion.section>
  );

  return (
    <motion.div
      key="home-screen"
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.14 } }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="flex-1 min-h-full w-full bg-black text-white flex flex-col overflow-x-hidden"
    >
      <div className="w-full flex-1 min-h-full flex flex-col px-4 pt-3 pb-[74px]">
        {/* Top Minimal Header */}
        <header className="flex items-center justify-between py-1">
          <h1 className="text-[26px] leading-none font-semibold tracking-[-0.03em] text-white select-none">
            <span>Gallery</span>
            <span className="font-medium text-[#BDBDBD]">X</span>
          </h1>
        </header>

        <AnimatePresence mode="wait">
          {activeTab === 'home' ? (
            <motion.main
              key="tab-home"
              initial={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col mt-3.5"
            >
              {/* AI Search (~80%) + Import (~20%) Row */}
              <div className="flex items-center gap-2 w-full">
                {/* AI Search Capsule */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenAISearch?.()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenAISearch?.();
                    }
                  }}
                  aria-label="Search anything you remember"
                  className="flex-1 min-w-0 h-[44px] rounded-full border border-white/25 bg-black pl-3 pr-1 flex items-center gap-2 cursor-pointer hover:border-white/45 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <Sparkles
                    className="w-[16px] h-[16px] text-white shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="flex-1 min-w-0 truncate text-[12.5px] text-[#A0A0A0] text-left select-none">
                    Search anything you remember...
                  </span>
                  <button
                    type="button"
                    aria-label="Voice search"
                    className="min-w-[36px] min-h-[36px] rounded-full bg-transparent flex items-center justify-center text-white shrink-0"
                  >
                    <AnimatedMicIcon
                      reducedMotion={Boolean(prefersReducedMotion)}
                      className="w-[17px] h-[17px]"
                    />
                  </button>
                </div>

                {/* Primary White Import Capsule */}
                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="shrink-0 h-[44px] px-3.5 rounded-full bg-white text-black text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#EAEAEA] active:scale-[0.97] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black whitespace-nowrap"
                >
                  <Upload
                    className="w-[14px] h-[14px] shrink-0"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Import</span>
                </button>
              </div>

              {/* Media Category Filters */}
              <div
                role="group"
                aria-label="Media category filters"
                className="mt-3 grid grid-cols-[1fr_1fr_1.18fr] gap-1.5 sm:gap-2"
              >
                {CATEGORIES.map((category) => {
                  const Icon = category.icon;
                  const isSelected = selectedCategory === category.id;

                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => toggleCategory(category.id)}
                      aria-pressed={isSelected}
                      className={`py-1.5 px-1.5 rounded-full border inline-flex items-center justify-center gap-1 sm:gap-1.5 text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                        isSelected
                          ? 'border-white bg-white/[0.14] text-white'
                          : 'border-white/20 bg-black text-white/90 hover:border-white/40 hover:bg-white/[0.03]'
                      }`}
                    >
                      <Icon
                        className="w-[13px] h-[13px] sm:w-[14px] sm:h-[14px] text-white shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{category.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Imported Gallery Sections OR Empty Gallery State */}
              {importedItems.length === 0 ? (
                <section
                  aria-label="Empty gallery"
                  className="flex-1 flex flex-col items-center justify-center text-center px-3 py-6"
                >
                  <EmptyGalleryIllustration />

                  <h2 className="mt-5 text-[18px] font-semibold text-white tracking-[-0.01em]">
                    No items yet
                  </h2>

                  <p className="mt-2 max-w-[29ch] text-[14px] leading-[1.45] text-[#A0A0A0]">
                    Import your photos, videos or documents to get started.
                  </p>

                  <button
                    type="button"
                    onClick={() => setIsImportOpen(true)}
                    className="mt-6 min-h-[48px] px-9 rounded-full bg-white text-black text-[14px] font-semibold inline-flex items-center justify-center gap-2.5 hover:bg-[#EAEAEA] active:scale-[0.97] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black whitespace-nowrap"
                  >
                    <Upload
                      className="w-[17px] h-[17px]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Import</span>
                  </button>
                </section>
              ) : selectedCategory && filteredItems.length === 0 ? (
                <section
                  aria-label={`Empty ${selectedCategory} category`}
                  className="flex-1 flex flex-col items-center justify-center text-center px-3 py-6"
                >
                  <EmptyGalleryIllustration />

                  <h2 className="mt-5 text-[18px] font-semibold text-white tracking-[-0.01em]">
                    No {selectedCategory} yet
                  </h2>

                  <p className="mt-2 max-w-[29ch] text-[14px] leading-[1.45] text-[#A0A0A0]">
                    Import {selectedCategory} from your device to view them here.
                  </p>

                  <button
                    type="button"
                    onClick={() => setIsImportOpen(true)}
                    className="mt-6 min-h-[48px] px-9 rounded-full bg-white text-black text-[14px] font-semibold inline-flex items-center justify-center gap-2.5 hover:bg-[#EAEAEA] active:scale-[0.97] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black whitespace-nowrap"
                  >
                    <Upload
                      className="w-[17px] h-[17px]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Import</span>
                  </button>
                </section>
              ) : (
                <div className="mt-5 space-y-6 pb-4">
                  {dateGroups.map((dateGroup) => {
                    const showSubLabels =
                      !selectedCategory && dateGroup.categoryBlocks.length > 1;

                    return (
                      <section
                        key={dateGroup.dateKey}
                        aria-label={dateGroup.label}
                      >
                        <h2 className="text-[14px] font-semibold text-white tracking-[-0.01em] mb-2.5">
                          {dateGroup.label}
                        </h2>

                        <div className="space-y-3.5">
                          {dateGroup.categoryBlocks.map((block) => (
                            <div key={block.category}>
                              {showSubLabels && (
                                <p className="text-[11px] font-medium text-[#A0A0A0] mb-1.5">
                                  {block.label}
                                </p>
                              )}

                              {block.category === 'images' ? (
                                <div className="grid grid-cols-3 gap-2">
                                  {block.items.map((item) => (
                                    <div
                                      key={item.id}
                                      role="button"
                                      tabIndex={0}
                                      data-gallery-thumb-id={item.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleImagePress(item, e.currentTarget);
                                      }}
                                      onKeyDown={(e) => {
                                        if (
                                          e.key === 'Enter' ||
                                          e.key === ' '
                                        ) {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          handleImagePress(
                                            item,
                                            e.currentTarget
                                          );
                                        }
                                      }}
                                      aria-label={`View ${item.name}`}
                                      className="relative aspect-square rounded-xl overflow-hidden border border-white/15 bg-white/[0.03] touch-manipulation select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                                    >
                                      {item.previewUrl ? (
                                        <img
                                          src={item.previewUrl}
                                          alt={item.name || 'Gallery image'}
                                          draggable={false}
                                          className="w-full h-full object-cover pointer-events-none select-none"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center text-[#A0A0A0]">
                                          <ImageIcon
                                            className="w-5 h-5"
                                            strokeWidth={1.6}
                                            aria-hidden="true"
                                          />
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : block.category === 'videos' ? (
                                <div className="grid grid-cols-2 gap-2.5">
                                  {block.items.map((item) => {
                                    const durationSec = videoDurations[item.id];
                                    return (
                                      <div
                                        key={item.id}
                                        role="button"
                                        tabIndex={0}
                                        data-gallery-video-id={item.id}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onSelectVideo?.(item);
                                        }}
                                        onKeyDown={(e) => {
                                          if (
                                            e.key === 'Enter' ||
                                            e.key === ' '
                                          ) {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            onSelectVideo?.(item);
                                          }
                                        }}
                                        aria-label={`Play ${item.name}`}
                                        className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-white/15 bg-white/[0.03] touch-manipulation select-none cursor-pointer active:scale-[0.985] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                                      >
                                        {item.previewUrl && (
                                          <video
                                            src={item.previewUrl}
                                            muted
                                            playsInline
                                            preload="metadata"
                                            onLoadedMetadata={(e) => {
                                              const dur =
                                                e.currentTarget.duration;
                                              if (
                                                Number.isFinite(dur) &&
                                                dur >= 0
                                              ) {
                                                setVideoDurations((prev) =>
                                                  prev[item.id] === dur
                                                    ? prev
                                                    : {
                                                        ...prev,
                                                        [item.id]: dur,
                                                      }
                                                );
                                              }
                                            }}
                                            className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none select-none"
                                          />
                                        )}
                                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                          <span className="w-8 h-8 rounded-full bg-black/70 border border-white/25 flex items-center justify-center text-white">
                                            <Play
                                              className="w-3.5 h-3.5 translate-x-[0.5px]"
                                              strokeWidth={2}
                                            />
                                          </span>
                                        </div>
                                        {durationSec !== undefined && (
                                          <span
                                            aria-label={`Duration ${formatThumbnailDuration(durationSec)}`}
                                            className="absolute bottom-2 right-2 z-10 px-1.5 py-0.5 rounded-md bg-black/75 border border-white/15 text-[10px] font-medium text-white tabular-nums leading-tight pointer-events-none select-none"
                                          >
                                            {formatThumbnailDuration(
                                              durationSec
                                            )}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  {block.items.map((item) => (
                                    <div
                                      key={item.id}
                                      className="flex items-center gap-3 px-3 py-2.5 rounded-2xl border border-white/15 bg-black"
                                    >
                                      <span className="w-9 h-9 rounded-xl border border-white/15 bg-white/[0.03] flex items-center justify-center text-white shrink-0">
                                        <FileText
                                          className="w-4 h-4"
                                          strokeWidth={1.75}
                                          aria-hidden="true"
                                        />
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-[13px] font-medium text-white truncate">
                                          {item.name}
                                        </p>
                                        <p className="text-[11px] text-[#A0A0A0] tabular-nums mt-0.5">
                                          {item.extension
                                            ? item.extension.toUpperCase()
                                            : 'FILE'}{' '}
                                          · {item.sizeLabel}
                                        </p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </motion.main>
          ) : activeTab === 'vault' ? (
            renderTabPlaceholder(
              'vault',
              'Secure Vault',
              'Private encrypted space for sensitive photos and documents will appear here.',
              Shield
            )
          ) : activeTab === 'folder' ? (
            renderTabPlaceholder(
              'folder',
              'Folders',
              'Organized collections and smart albums will appear here once items are imported.',
              Folder
            )
          ) : (
            renderTabPlaceholder(
              'profile',
              'Profile',
              'Account preferences, storage overview, and retrieval settings will appear here.',
              User
            )
          )}
        </AnimatePresence>
      </div>

      {/* Floating Bottom Navigation Bar */}
      <HomeBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Import Action Bottom Sheet */}
      <ImportBottomSheet
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImportItems={onImportItems}
      />
    </motion.div>
  );
};
