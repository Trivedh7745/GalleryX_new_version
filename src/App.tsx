import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SplashScreen } from './screens/SplashScreen';
import { LoginScreen } from './screens/LoginScreen';
import { HomeScreen } from './screens/HomeScreen';
import { AISearchScreen } from './screens/AISearchScreen';
import { SearchHistoryScreen } from './screens/SearchHistoryScreen';
import { PreviewSlideSwitcher } from './components/common/PreviewSlideSwitcher';
import { FullScreenImageViewer } from './components/viewer/FullScreenImageViewer';
import { FullScreenVideoViewer } from './components/viewer/FullScreenVideoViewer';
import {
  loadRecentSearchContexts,
  removeSearchContext,
  resetDefaultSearchContexts,
  upsertSearchContext,
} from './utils/searchHistory';
import {
  groupItemsByImportDate,
  sortImportedItemsByCategory,
} from './utils/importClassifier';
import {
  getTransientMediaBlob,
  loadPersistedAlbums,
  loadPersistedGalleryMedia,
  persistMediaItem,
  persistMediaItemsBatch,
  registerTransientMediaBlob,
  removePersistedMediaItem,
  savePersistedAlbums,
} from './utils/mediaStorage';
import type {
  AppScreen,
  ImportedMediaItem,
  SearchContextItem,
} from './types/navigation';

const IPhoneStatusBar: React.FC<{ overlayMode?: boolean }> = ({
  overlayMode = false,
}) => (
  <div
    className={`hidden min-[420px]:grid grid-cols-[1fr_auto_1fr] items-center px-6 pt-3 pb-2 text-[12px] font-semibold text-white select-none shrink-0 pointer-events-none relative ${
      overlayMode ? 'bg-transparent z-[55]' : 'bg-black z-20'
    }`}
    aria-hidden="true"
  >
    {/* Left iOS Time */}
    <span className="tabular-nums tracking-[-0.02em] pl-1">9:41</span>

    {/* Center Dynamic Island */}
    <div className="relative flex items-center justify-end w-[96px] h-[27px] rounded-full bg-black ring-1 ring-white/[0.14] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)] px-2.5">
      <span className="w-3 h-3 rounded-full bg-[#0F1218] ring-1 ring-white/15 flex items-center justify-center">
        <span className="w-1.5 h-1.5 rounded-full bg-[#242B38]" />
      </span>
    </div>

    {/* Right iOS Cellular, Wi-Fi & Battery */}
    <div className="flex items-center justify-end gap-1.5 text-white pr-0.5">
      {/* 4-bar Cellular Signal */}
      <svg viewBox="0 0 18 12" className="w-[15px] h-[11px]" fill="currentColor">
        <rect x="1" y="8" width="2.6" height="3.5" rx="0.8" />
        <rect x="5" y="5.8" width="2.6" height="5.7" rx="0.8" />
        <rect x="9" y="3.5" width="2.6" height="8" rx="0.8" />
        <rect x="13" y="1" width="2.6" height="10.5" rx="0.8" />
      </svg>

      {/* iOS Wi-Fi */}
      <svg viewBox="0 0 16 12" className="w-[14px] h-[11px]" fill="currentColor">
        <path d="M8 2.4C4.9 2.4 2.1 3.6 0 5.6l1.4 1.4C3.1 5.3 5.4 4.3 8 4.3s4.9 1 6.6 2.7L16 5.6C13.9 3.6 11.1 2.4 8 2.4Zm0 3.7c-1.9 0-3.7.8-5 2l1.4 1.4c.9-.9 2.2-1.4 3.6-1.4s2.7.5 3.6 1.4L13 8.1c-1.3-1.2-3.1-2-5-2Zm0 3.6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z" />
      </svg>

      {/* iOS Battery */}
      <svg viewBox="0 0 25 12" className="w-[22px] h-[11px]" fill="none">
        <rect
          x="0.75"
          y="0.75"
          width="20.5"
          height="10.5"
          rx="3"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <rect x="2.2" y="2.2" width="17.6" height="7.6" rx="1.6" fill="currentColor" />
        <path
          d="M22.8 4.2v3.6a1.5 1.5 0 0 0 0-3.6Z"
          fill="currentColor"
          fillOpacity="0.5"
        />
      </svg>
    </div>
  </div>
);

const IPhoneHomeIndicator: React.FC<{ overlayMode?: boolean }> = ({
  overlayMode = false,
}) => (
  <div
    className={`hidden min-[420px]:flex items-center justify-center h-6 shrink-0 pointer-events-none relative ${
      overlayMode ? 'bg-transparent z-[55]' : 'bg-black z-20'
    }`}
    aria-hidden="true"
  >
    <span className="w-[122px] h-[4.5px] rounded-full bg-white/85" />
  </div>
);

const DEFAULT_ALBUMS = ['Recents', 'Camera', 'Travel', 'Receipts'];

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('splash');
  const [splashKey, setSplashKey] = useState(0);
  const [recentContexts, setRecentContexts] = useState<SearchContextItem[]>(() =>
    loadRecentSearchContexts()
  );
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [importedItems, setImportedItems] = useState<ImportedMediaItem[]>([]);
  const [, setVaultItems] = useState<ImportedMediaItem[]>([]);
  const [albums, setAlbums] = useState<string[]>(() =>
    loadPersistedAlbums(DEFAULT_ALBUMS)
  );
  const [selectedMedia, setSelectedMedia] = useState<ImportedMediaItem | null>(
    null
  );
  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<ImportedMediaItem | null>(
    null
  );
  const [videoViewerOpen, setVideoViewerOpen] = useState(false);
  const [viewerOriginRect, setViewerOriginRect] = useState<DOMRect | null>(
    null
  );
  const [viewerAspectRatio, setViewerAspectRatio] = useState<
    number | undefined
  >(undefined);
  const [undoDeleted, setUndoDeleted] = useState<{
    item: ImportedMediaItem;
    reopenTarget: 'image' | 'video' | null;
  } | null>(null);

  const importedItemsRef = useRef<ImportedMediaItem[]>([]);
  importedItemsRef.current = importedItems;
  const undoTimerRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const savedScrollTopRef = useRef(0);

  // Hydrate persisted media & import dates from IndexedDB on app start
  useEffect(() => {
    let active = true;
    loadPersistedGalleryMedia().then(({ galleryItems, vaultItems }) => {
      if (!active) {
        galleryItems.forEach((i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl));
        vaultItems.forEach((i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl));
        return;
      }
      if (galleryItems.length > 0) {
        setImportedItems((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const merged = [
            ...prev,
            ...galleryItems.filter((g) => !existingIds.has(g.id)),
          ];
          return sortImportedItemsByCategory(merged);
        });
      }
      if (vaultItems.length > 0) {
        setVaultItems(vaultItems);
      }
    });

    return () => {
      active = false;
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      importedItemsRef.current.forEach((item) => {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  const activeSelectedMedia = useMemo(() => {
    if (!selectedMedia) return null;
    return (
      importedItems.find((item) => item.id === selectedMedia.id) ||
      selectedMedia
    );
  }, [importedItems, selectedMedia]);

  const viewerImages = useMemo(() => {
    const grouped = groupItemsByImportDate(
      importedItems.filter((item) => item.category === 'images')
    ).flatMap((group) => group.items);
    if (
      activeSelectedMedia &&
      !grouped.some((item) => item.id === activeSelectedMedia.id)
    ) {
      return [activeSelectedMedia, ...grouped];
    }
    return grouped;
  }, [activeSelectedMedia, importedItems]);

  const activeSelectedVideo = useMemo(() => {
    if (!selectedVideo) return null;
    return (
      importedItems.find((item) => item.id === selectedVideo.id) ||
      selectedVideo
    );
  }, [importedItems, selectedVideo]);

  const viewerVideos = useMemo(() => {
    const grouped = groupItemsByImportDate(
      importedItems.filter((item) => item.category === 'videos')
    ).flatMap((group) => group.items);
    if (
      activeSelectedVideo &&
      !grouped.some((item) => item.id === activeSelectedVideo.id)
    ) {
      return [activeSelectedVideo, ...grouped];
    }
    return grouped;
  }, [activeSelectedVideo, importedItems]);

  const handleImagePress = useCallback(
    (
      media: ImportedMediaItem,
      originRect?: DOMRect | null,
      aspectRatio?: number
    ) => {
      if (scrollContainerRef.current) {
        savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
      }
      setVideoViewerOpen(false);
      setSelectedVideo(null);
      setSelectedMedia(media);
      setViewerOriginRect(originRect ?? null);
      setViewerAspectRatio(aspectRatio);
      setViewerOpen(true);
    },
    []
  );

  const handleVideoPress = useCallback((media: ImportedMediaItem) => {
    if (scrollContainerRef.current) {
      savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    setViewerOpen(false);
    setSelectedMedia(null);
    setSelectedVideo(media);
    setVideoViewerOpen(true);
  }, []);

  const handleCloseViewer = useCallback(() => {
    setViewerOpen(false);
    setSelectedMedia(null);
    setViewerOriginRect(null);
    setViewerAspectRatio(undefined);
  }, []);

  const handleCloseVideoViewer = useCallback(() => {
    setVideoViewerOpen(false);
    setSelectedVideo(null);
  }, []);

  useLayoutEffect(() => {
    if (!viewerOpen && !videoViewerOpen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = savedScrollTopRef.current;
    }
  }, [viewerOpen, videoViewerOpen]);

  const getThumbnailRect = useCallback((imageId: string): DOMRect | null => {
    const nodes = document.querySelectorAll<HTMLElement>('[data-gallery-thumb-id]');
    for (let i = 0; i < nodes.length; i += 1) {
      if (nodes[i].getAttribute('data-gallery-thumb-id') === imageId) {
        const imgEl = nodes[i].querySelector('img');
        return (imgEl || nodes[i]).getBoundingClientRect();
      }
    }
    return null;
  }, []);

  const handleImportItems = useCallback((newItems: ImportedMediaItem[]) => {
    if (newItems.length === 0) return;
    void persistMediaItemsBatch(newItems, false);
    setImportedItems((prev) =>
      sortImportedItemsByCategory([...newItems, ...prev])
    );
  }, []);

  const handleUpdateImage = useCallback(
    (id: string, patch: Partial<ImportedMediaItem>) => {
      setImportedItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const updated = { ...item, ...patch };
          void persistMediaItem(updated, { inVault: false });
          return updated;
        })
      );
    },
    []
  );

  const handleCreateAlbum = useCallback((albumName: string) => {
    const trimmed = albumName.trim();
    if (!trimmed) return;
    setAlbums((prev) => {
      if (prev.includes(trimmed)) return prev;
      const next = [...prev, trimmed];
      savePersistedAlbums(next);
      return next;
    });
  }, []);

  const handleCopyToAlbum = useCallback(
    (item: ImportedMediaItem, albumName: string) => {
      const copyId = `${item.id}-copy-${Date.now()}`;
      const existingBlob = getTransientMediaBlob(item.id);
      if (existingBlob) {
        registerTransientMediaBlob(copyId, existingBlob);
      }
      const copyItem: ImportedMediaItem = {
        ...item,
        id: copyId,
        albumName,
        importedAt: Date.now(),
      };
      void persistMediaItem(copyItem, { inVault: false, explicitBlob: existingBlob });
      setImportedItems((prev) => sortImportedItemsByCategory([copyItem, ...prev]));
    },
    []
  );

  const handleMoveToVault = useCallback((item: ImportedMediaItem) => {
    void persistMediaItem(item, { inVault: true });
    setVaultItems((prev) => [item, ...prev]);
    setImportedItems((prev) => prev.filter((entry) => entry.id !== item.id));
  }, []);

  const handleRemoveFromGalleryX = useCallback(
    (item: ImportedMediaItem) => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      const remainingCategoryCount = importedItemsRef.current.filter(
        (entry) => entry.category === item.category && entry.id !== item.id
      ).length;

      void removePersistedMediaItem(item.id);
      setImportedItems((prev) => prev.filter((entry) => entry.id !== item.id));
      setUndoDeleted({
        item,
        reopenTarget:
          item.category === 'videos'
            ? 'video'
            : remainingCategoryCount === 0
              ? 'image'
              : null,
      });

      undoTimerRef.current = window.setTimeout(() => {
        undoTimerRef.current = null;
        setUndoDeleted(null);
      }, 4800);
    },
    []
  );

  const handleUndoDelete = useCallback(() => {
    if (!undoDeleted) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const { item, reopenTarget } = undoDeleted;
    void persistMediaItem(item, { inVault: false });
    setImportedItems((prev) => sortImportedItemsByCategory([item, ...prev]));
    if (item.category === 'videos' && (reopenTarget === 'video' || videoViewerOpen)) {
      setSelectedVideo(item);
      setVideoViewerOpen(true);
    } else if (
      item.category === 'images' &&
      (reopenTarget === 'image' || viewerOpen)
    ) {
      setSelectedMedia(item);
      setViewerOriginRect(null);
      setViewerAspectRatio(undefined);
      setViewerOpen(true);
    }
    setUndoDeleted(null);
  }, [undoDeleted, videoViewerOpen, viewerOpen]);

  const handleSplashComplete = useCallback(() => {
    setCurrentScreen('login');
  }, []);

  const handleReplaySplash = useCallback(() => {
    setSplashKey((prev) => prev + 1);
    setCurrentScreen('splash');
  }, []);

  const handleLoginSuccess = useCallback(() => {
    setCurrentScreen('home');
  }, []);

  const handleSignOut = useCallback(() => {
    setCurrentScreen('login');
  }, []);

  const handleRunSearch = useCallback((query: string) => {
    setActiveSearchQuery(query);
    setRecentContexts((prev) => upsertSearchContext(prev, query));
  }, []);

  const handleClearSearch = useCallback(() => {
    setActiveSearchQuery('');
  }, []);

  const handleSelectHistoryQuery = useCallback((query: string) => {
    setActiveSearchQuery(query);
    setRecentContexts((prev) => upsertSearchContext(prev, query));
    setCurrentScreen('ai-search');
  }, []);

  const handleRemoveHistoryItem = useCallback((id: string) => {
    setRecentContexts((prev) => removeSearchContext(prev, id));
  }, []);

  const handleResetHistory = useCallback(() => {
    setRecentContexts(resetDefaultSearchContexts());
  }, []);

  const handleSelectScreen = useCallback((screen: AppScreen) => {
    setViewerOpen(false);
    setSelectedMedia(null);
    setVideoViewerOpen(false);
    setSelectedVideo(null);
    setViewerOriginRect(null);
    setViewerAspectRatio(undefined);
    if (screen === 'splash') {
      setSplashKey((prev) => prev + 1);
    }
    if (screen === 'ai-search') {
      setActiveSearchQuery('');
    }
    setCurrentScreen(screen);
  }, []);

  return (
    <div className="min-h-[100dvh] w-full bg-black min-[420px]:bg-[#ECEFF3] text-white flex flex-col items-center justify-center min-[420px]:py-4 min-[420px]:px-4 overflow-x-hidden">
      {/* Realistic Portrait iPhone Titanium Hardware Mockup (393x852 target, 9:19.5 ratio in preview; full-bleed on phones < 420px) */}
      <div className="relative w-full h-[100dvh] min-[420px]:h-auto min-[420px]:min-h-0 min-[420px]:w-[min(393px,calc(100vw-32px),calc((100dvh-96px)*9/19.5))] min-[420px]:aspect-[9/19.5] min-[420px]:max-h-[852px] min-[420px]:p-[3px] min-[420px]:rounded-[54px] min-[420px]:bg-gradient-to-b min-[420px]:from-[#D4D8DF] min-[420px]:via-[#8E949E] min-[420px]:to-[#B5BAC4] min-[420px]:shadow-[0_32px_70px_-15px_rgba(15,23,42,0.35),0_12px_28px_-8px_rgba(15,23,42,0.2)] flex flex-col shrink-0">
        {/* Left side hardware buttons (Action + Volume Up / Down) */}
        <span
          aria-hidden="true"
          className="hidden min-[420px]:block absolute -left-[3px] top-[112px] w-[3px] h-[26px] rounded-l-sm bg-[#9AA0AA]"
        />
        <span
          aria-hidden="true"
          className="hidden min-[420px]:block absolute -left-[3px] top-[156px] w-[3px] h-[44px] rounded-l-sm bg-[#9AA0AA]"
        />
        <span
          aria-hidden="true"
          className="hidden min-[420px]:block absolute -left-[3px] top-[210px] w-[3px] h-[44px] rounded-l-sm bg-[#9AA0AA]"
        />

        {/* Right side hardware button (Power) */}
        <span
          aria-hidden="true"
          className="hidden min-[420px]:block absolute -right-[3px] top-[174px] w-[3px] h-[68px] rounded-r-sm bg-[#9AA0AA]"
        />

        {/* Inner Glossy Black iPhone Bezel */}
        <div className="relative flex-1 min-h-0 w-full bg-black min-[420px]:p-[9px] min-[420px]:rounded-[51px] min-[420px]:bg-[#0B0B0D] flex flex-col">
          {/* iPhone OLED Display Viewport */}
          <div
            className="relative flex-1 min-h-0 w-full bg-black min-[420px]:rounded-[42px] overflow-hidden flex flex-col [transform:translate3d(0,0,0)]"
            style={{
              paddingTop: 'env(safe-area-inset-top)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            <IPhoneStatusBar overlayMode={viewerOpen || videoViewerOpen} />

            <div
              ref={scrollContainerRef}
              aria-hidden={viewerOpen || videoViewerOpen}
              className={`relative flex-1 min-h-0 w-full flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar ${
                viewerOpen || videoViewerOpen ? 'pointer-events-none' : ''
              }`}
            >
              <AnimatePresence mode="wait">
                {currentScreen === 'splash' ? (
                  <SplashScreen
                    key={`splash-${splashKey}`}
                    onComplete={handleSplashComplete}
                  />
                ) : currentScreen === 'login' ? (
                  <LoginScreen
                    key="login"
                    onReplaySplash={handleReplaySplash}
                    onLoginSuccess={handleLoginSuccess}
                  />
                ) : currentScreen === 'home' ? (
                  <HomeScreen
                    key="home"
                    importedItems={importedItems}
                    onImportItems={handleImportItems}
                    onSelectImage={handleImagePress}
                    onSelectVideo={handleVideoPress}
                    onSignOut={handleSignOut}
                    onOpenAISearch={() => {
                      setActiveSearchQuery('');
                      setCurrentScreen('ai-search');
                    }}
                  />
                ) : currentScreen === 'ai-search' ? (
                  <AISearchScreen
                    key="ai-search"
                    recentContexts={recentContexts}
                    activeQuery={activeSearchQuery}
                    onBack={() => {
                      setActiveSearchQuery('');
                      setCurrentScreen('home');
                    }}
                    onOpenHistory={() => setCurrentScreen('search-history')}
                    onRunSearch={handleRunSearch}
                    onClearSearch={handleClearSearch}
                  />
                ) : (
                  <SearchHistoryScreen
                    key="search-history"
                    history={recentContexts}
                    onBack={() => setCurrentScreen('ai-search')}
                    onSelectQuery={handleSelectHistoryQuery}
                    onRemoveItem={handleRemoveHistoryItem}
                    onResetDefaults={handleResetHistory}
                  />
                )}
              </AnimatePresence>
            </div>

            {viewerOpen && activeSelectedMedia && (
              <FullScreenImageViewer
                key={activeSelectedMedia.id}
                media={activeSelectedMedia}
                images={viewerImages}
                initialImageId={activeSelectedMedia.id}
                initialImageUri={activeSelectedMedia.previewUrl}
                initialOriginRect={viewerOriginRect}
                initialAspectRatio={viewerAspectRatio}
                getThumbnailRect={getThumbnailRect}
                albums={albums}
                onClose={handleCloseViewer}
                onUpdateImage={handleUpdateImage}
                onCopyToAlbum={handleCopyToAlbum}
                onCreateAlbum={handleCreateAlbum}
                onMoveToVault={handleMoveToVault}
                onRemoveFromGalleryX={handleRemoveFromGalleryX}
              />
            )}

            {videoViewerOpen && activeSelectedVideo && (
              <FullScreenVideoViewer
                key={activeSelectedVideo.id}
                media={activeSelectedVideo}
                videos={viewerVideos}
                initialVideoId={activeSelectedVideo.id}
                albums={albums}
                onClose={handleCloseVideoViewer}
                onUpdateVideo={handleUpdateImage}
                onCopyToAlbum={handleCopyToAlbum}
                onCreateAlbum={handleCreateAlbum}
                onMoveToVault={handleMoveToVault}
                onRemoveFromGalleryX={handleRemoveFromGalleryX}
              />
            )}

            {/* Undo Toast for GalleryX Deletion */}
            <AnimatePresence>
              {undoDeleted && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.18 }}
                  className="fixed bottom-[84px] min-[420px]:bottom-[98px] left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 px-4 py-2 rounded-full bg-[#111111]/95 border border-[#555555] shadow-2xl"
                >
                  <span className="text-[12px] text-white whitespace-nowrap">
                    Removed from GalleryX
                  </span>
                  <button
                    type="button"
                    onClick={handleUndoDelete}
                    className="text-[12px] font-semibold text-white underline underline-offset-2 hover:text-[#EAEAEA]"
                  >
                    Undo
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <IPhoneHomeIndicator overlayMode={viewerOpen || videoViewerOpen} />
          </div>
        </div>
      </div>

      {/* Preview Slide Switcher docked cleanly below the iPhone frame */}
      <PreviewSlideSwitcher
        currentScreen={currentScreen}
        onSelectScreen={handleSelectScreen}
      />
    </div>
  );
}
