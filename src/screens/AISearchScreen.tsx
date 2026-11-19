import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Sparkles,
  Mic,
  Clock,
  ChevronRight,
  X,
} from 'lucide-react';
import { AnimatedMicIcon } from '../components/common/AnimatedMicIcon';
import type { SearchContextItem } from '../types/navigation';

interface AISearchScreenProps {
  recentContexts: SearchContextItem[];
  activeQuery?: string;
  onBack: () => void;
  onOpenHistory: () => void;
  onRunSearch: (query: string) => void;
  onClearSearch?: () => void;
}

const PaperPlaneSendIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.95"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-[18px] h-[18px] translate-x-[0.5px]"
    aria-hidden="true"
  >
    <path d="M3.6 5.3Q3.1 4.3 4.2 4.8L20.5 11.4Q21.4 12 20.5 12.6L4.2 19.2Q3.1 19.7 3.6 18.7L6.8 12.5Q7.1 12 6.8 11.5Z" />
    <path d="M7.1 12H14.6" />
  </svg>
);

export const AISearchScreen: React.FC<AISearchScreenProps> = ({
  recentContexts,
  activeQuery = '',
  onBack,
  onOpenHistory,
  onRunSearch,
  onClearSearch,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [inputQuery, setInputQuery] = useState(activeQuery);
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(
    activeQuery.trim() ? activeQuery.trim() : null
  );
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const trimmed = activeQuery.trim();
    if (trimmed) {
      setInputQuery(trimmed);
      setSubmittedQuery(trimmed);
    }
  }, [activeQuery]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 60);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(focusTimer);
    };
  }, []);

  const executeSearch = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setInputQuery(trimmed);
    setSubmittedQuery(trimmed);
    onRunSearch(trimmed);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    executeSearch(inputQuery);
  };

  const handleClearResults = () => {
    setInputQuery('');
    setSubmittedQuery(null);
    onClearSearch?.();
  };

  const visibleCapsules = recentContexts.slice(0, 6);

  return (
    <motion.div
      key="ai-search-screen"
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="flex-1 min-h-full w-full bg-black text-white flex flex-col overflow-x-hidden"
    >
      <div className="w-full flex-1 min-h-full flex flex-col px-4 pt-2 pb-6">
        {/* Top Navigation: Back Arrow + "AI Search" (no GalleryX logo) */}
        <header className="flex items-center gap-1.5 py-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home Gallery"
            className="min-w-[44px] min-h-[44px] -ml-2.5 flex items-center justify-center rounded-full text-white hover:bg-white/[0.08] active:scale-[0.95] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.9} />
          </button>

          <h1 className="text-[20px] leading-none font-semibold tracking-[-0.02em] text-white select-none">
            AI Search
          </h1>
        </header>

        {/* Full-width AI Search Bar */}
        <form onSubmit={handleSubmit} className="mt-2.5">
          <div className="w-full h-[48px] rounded-full bg-black border border-white/30 focus-within:border-white/80 pl-3.5 pr-1 flex items-center gap-2.5 transition-colors">
            <Sparkles
              className="w-[18px] h-[18px] text-white shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Search anything you remember..."
              aria-label="Search anything you remember"
              className="flex-1 min-w-0 h-full bg-transparent text-[13.5px] text-white placeholder:text-[#A0A0A0] focus:outline-none caret-white"
            />
            {inputQuery.length > 0 && (
              <button
                type="button"
                onClick={handleClearResults}
                aria-label="Clear search query"
                className="min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.9} />
              </button>
            )}
            <div className="relative w-[40px] h-[40px] flex items-center justify-center shrink-0">
              <AnimatePresence mode="wait" initial={false}>
                {inputQuery.trim().length > 0 ? (
                  <motion.button
                    key="send-button"
                    type="submit"
                    aria-label="Send search"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 0, scale: 0.78 }
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.78 }
                    }
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="w-[38px] h-[38px] rounded-full bg-white text-black flex items-center justify-center hover:bg-[#EAEAEA] active:scale-[0.94] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <PaperPlaneSendIcon />
                  </motion.button>
                ) : (
                  <motion.button
                    key="mic-button"
                    type="button"
                    onClick={() => setIsVoiceOpen(true)}
                    aria-label="Voice search"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 0, scale: 0.82 }
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.82 }
                    }
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="w-[40px] h-[40px] rounded-full bg-transparent flex items-center justify-center text-white active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <AnimatedMicIcon
                      reducedMotion={Boolean(prefersReducedMotion)}
                    />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </form>

        {/* Recent Search Contexts */}
        <section aria-label="Recent search contexts" className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-medium text-[#A0A0A0]">
              Recent search contexts
            </h2>

            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[36px] pl-2 pr-0.5 -mr-1 inline-flex items-center gap-0.5 text-[12.5px] font-medium text-white hover:text-white/80 active:scale-[0.97] transition-all rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <span>See all</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.9} />
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            {visibleCapsules.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => executeSearch(item.query)}
                title={item.query}
                className="h-[46px] w-full min-w-0 rounded-full bg-black border border-white/22 hover:border-white/55 hover:bg-white/[0.04] active:scale-[0.98] px-3 flex items-center gap-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <Clock
                  className="w-[13.5px] h-[13.5px] text-[#A0A0A0] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="text-[11.5px] leading-[1.25] font-normal text-white line-clamp-2 overflow-hidden break-words">
                  {item.query}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Placeholder Prototype Search Results */}
        {submittedQuery && (
          <section
            aria-label="Search results"
            className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8"
          >
            <motion.div
              key="prototype-results"
              initial={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="w-full flex flex-col items-center text-center"
            >
              <div className="w-12 h-12 rounded-full border border-white/20 bg-white/[0.04] flex items-center justify-center text-white">
                <Sparkles className="w-5 h-5" strokeWidth={1.75} />
              </div>

              <h3 className="mt-4 text-[17px] font-semibold text-white tracking-[-0.01em]">
                Searching by memory
              </h3>

              <p className="mt-1.5 text-[13px] font-medium text-white/90 max-w-[30ch] break-words">
                &ldquo;{submittedQuery}&rdquo;
              </p>

              <p className="mt-2 max-w-[30ch] text-[13px] leading-[1.45] text-[#A0A0A0]">
                Placeholder results preview: matching photos, videos, and
                documents will appear here once media is imported.
              </p>

              <button
                type="button"
                onClick={handleClearResults}
                className="mt-5 min-h-[40px] px-5 rounded-full border border-white/25 text-xs font-medium text-white hover:border-white/55 hover:bg-white/[0.05] active:scale-[0.97] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                Clear search
              </button>
            </motion.div>
          </section>
        )}
      </div>

      {/* Voice Search Placeholder Sheet */}
      <AnimatePresence>
        {isVoiceOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Voice Search"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsVoiceOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full bg-[#0B0B0B] border-t border-white/20 rounded-t-3xl px-5 pt-3 pb-7 text-center shadow-2xl"
            >
              <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4" />

              <div className="relative my-5 flex items-center justify-center">
                {!prefersReducedMotion && (
                  <motion.span
                    animate={{ scale: [1, 1.4, 1], opacity: [0.35, 0, 0.35] }}
                    transition={{
                      repeat: Infinity,
                      duration: 1.7,
                      ease: 'easeInOut',
                    }}
                    className="absolute w-20 h-20 rounded-full border border-white/40"
                    aria-hidden="true"
                  />
                )}
                <div className="w-14 h-14 rounded-full bg-white text-black flex items-center justify-center">
                  <Mic className="w-5 h-5" strokeWidth={1.9} />
                </div>
              </div>

              <h2 className="text-base font-semibold text-white">
                Listening...
              </h2>
              <p className="mt-1.5 max-w-[28ch] mx-auto text-xs leading-relaxed text-[#A0A0A0]">
                Speak what you remember, or test with a sample memory prompt.
              </p>

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsVoiceOpen(false);
                    executeSearch('College farewell photos');
                  }}
                  className="w-full min-h-[44px] rounded-full bg-white text-black text-xs font-semibold hover:bg-[#EAEAEA] active:scale-[0.98] transition-all"
                >
                  Try &ldquo;College farewell photos&rdquo;
                </button>
                <button
                  type="button"
                  onClick={() => setIsVoiceOpen(false)}
                  className="w-full min-h-[44px] rounded-full border border-white/25 text-white text-xs font-medium hover:border-white/50 hover:bg-white/[0.04] active:scale-[0.98] transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
