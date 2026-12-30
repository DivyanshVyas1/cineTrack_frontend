import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import YouTube from "react-youtube";
import { toast } from "react-toastify";
import {
  fetchMusicLyrics,
  fetchMusicRelated,
  fetchMusicUpNext,
} from "../../services/musicService";

const MusicPlayerContext = createContext(null);

const isMobileBrowser = () => {
  if (typeof window === "undefined") return false;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  return Boolean(coarse || mobileUA);
};

// Keep non-zero dimensions (200x200) inside viewport so iOS Safari / Android Chrome
// actually decode and play YouTube iframe audio without throttling it.
const ACTIVE_PLAYER_OPTS = {
  height: "200",
  width: "200",
  playerVars: {
    autoplay: 1,
    controls: 0,
    playsinline: 1,
    rel: 0,
  },
};

const PRELOAD_PLAYER_OPTS = {
  height: "200",
  width: "200",
  playerVars: {
    autoplay: 0,
    controls: 0,
    playsinline: 1,
    rel: 0,
  },
};

const PreloadedYouTubePlayer = memo(function PreloadedYouTubePlayer({
  videoId,
  opts,
  onReady,
  onStateChange,
  onError,
}) {
  return (
    <YouTube
      videoId={videoId}
      opts={opts}
      onReady={(e) => onReady(videoId, e)}
      onStateChange={(e) => onStateChange(videoId, e)}
      onError={() => onError(videoId)}
    />
  );
});

export function extractVideoId(src) {
  if (!src) return "";
  const str = String(src).trim();
  if (!str) return "";
  return str.startsWith("/api/") ? str.split("/").pop() : str;
}

export function MusicPlayerProvider({ children }) {
  const isMobileRef = useRef(isMobileBrowser());
  const isMobile = isMobileRef.current;

  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // For mobile single reusable iframe: keep initial videoId stable so switching
  // songs calls player.loadVideoById() synchronously inside the tap handler.
  const [mobileMountVideoId, setMobileMountVideoId] = useState(null);

  // Queue & suggestions
  const [upNext, setUpNext] = useState([]);
  const [upNextLoading, setUpNextLoading] = useState(false);
  const [history, setHistory] = useState([]);

  const [related, setRelated] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(false);

  const [lyrics, setLyrics] = useState(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  // Expanded YouTube Music-style overlay state
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState("upnext");

  // Single reusable player ref for mobile
  const mobilePlayerRef = useRef(null);

  // Desktop multi-iframe preload pool: videoId -> YT.Player instance
  const playersMapRef = useRef(new Map());
  const warmingIdsRef = useRef(new Set());
  const warmedIdsRef = useRef(new Set());
  const lastActiveIdRef = useRef(null);

  const pollRef = useRef(null);
  const bufferWatchdogRef = useRef(null);
  const isPlayingRef = useRef(false);
  const currentTrackRef = useRef(null);
  const currentTimeRef = useRef(0);
  const upNextRef = useRef([]);
  const historyRef = useRef([]);

  // Simple in-memory caches per videoId to save API requests
  const upNextCacheRef = useRef(new Map());
  const relatedCacheRef = useRef(new Map());
  const lyricsCacheRef = useRef(new Map());

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    upNextRef.current = upNext;
  }, [upNext]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const getActivePlayer = useCallback(() => {
    if (isMobileRef.current) return mobilePlayerRef.current;
    const id = currentTrackRef.current?.videoId;
    if (!id) return null;
    return playersMapRef.current.get(id) || null;
  }, []);

  const clearWatchdog = useCallback(() => {
    if (bufferWatchdogRef.current) {
      clearTimeout(bufferWatchdogRef.current);
      bufferWatchdogRef.current = null;
    }
  }, []);

  // Prevent infinite loading spinner if mobile OS blocks initial async autoplay
  useEffect(() => {
    clearWatchdog();
    if (!isPlaying || !isBuffering || !currentTrack?.videoId) return undefined;

    bufferWatchdogRef.current = setTimeout(() => {
      const player = getActivePlayer();
      let state = -1;
      try {
        state = player?.getPlayerState?.();
      } catch {
        state = -1;
      }
      // If still unstarted (-1), cued (5), or paused (2), autoplay was likely blocked.
      // Reset to paused so a single direct tap starts playback cleanly.
      if (state === -1 || state === 5 || state === 2 || state == null) {
        setIsBuffering(false);
        setIsPlaying(false);
      } else if (state === 1) {
        setIsBuffering(false);
      }
    }, 6500);

    return clearWatchdog;
  }, [isPlaying, isBuffering, currentTrack?.videoId, getActivePlayer, clearWatchdog]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const startPolling = useCallback(() => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      const player = getActivePlayer();
      if (!player) return;
      try {
        const time = await player.getCurrentTime();
        const dur = await player.getDuration();
        if (typeof time === "number" && !Number.isNaN(time)) {
          setCurrentTime(time);
        }
        if (typeof dur === "number" && dur > 0) {
          setDuration(dur);
        }
      } catch {
        // player might be transitioning
      }
    }, 500);
  }, [getActivePlayer, stopPolling]);

  useEffect(() => {
    if (isPlaying && currentTrack) {
      startPolling();
    } else {
      stopPolling();
    }
    return stopPolling;
  }, [isPlaying, currentTrack, startPolling, stopPolling]);

  // Desktop preload window: current + next 2 + prev 2
  const poolVideoIds = useMemo(() => {
    if (isMobile || !currentTrack?.videoId) return [];
    const ids = new Set();
    ids.add(currentTrack.videoId);
    for (const t of upNext.slice(0, 2)) {
      const id = extractVideoId(t?.videoId);
      if (id) ids.add(id);
    }
    for (const t of history.slice(-2)) {
      const id = extractVideoId(t?.videoId);
      if (id) ids.add(id);
    }
    return Array.from(ids);
  }, [isMobile, currentTrack?.videoId, upNext, history]);

  // Remove stale desktop player refs when they leave the preload window
  useEffect(() => {
    if (isMobile) return;
    const allowed = new Set(poolVideoIds);
    for (const [id] of playersMapRef.current) {
      if (!allowed.has(id)) {
        playersMapRef.current.delete(id);
        warmingIdsRef.current.delete(id);
        warmedIdsRef.current.delete(id);
      }
    }
  }, [isMobile, poolVideoIds]);

  // Desktop: silence background players & start active preloaded player on switch
  useEffect(() => {
    if (isMobile) return;
    const activeId = currentTrack?.videoId || null;
    if (!activeId) {
      lastActiveIdRef.current = null;
      return;
    }

    for (const [id, player] of playersMapRef.current) {
      if (id !== activeId && !warmingIdsRef.current.has(id)) {
        try {
          player?.mute?.();
          player?.pauseVideo?.();
        } catch {
          // ignore
        }
      }
    }

    const isNewSwitch = lastActiveIdRef.current !== activeId;
    lastActiveIdRef.current = activeId;
    if (!isNewSwitch) return;

    warmingIdsRef.current.delete(activeId);

    const activePlayer = playersMapRef.current.get(activeId);
    if (!activePlayer) return;

    try {
      activePlayer.unMute?.();
      activePlayer.setVolume?.(100);
      activePlayer.seekTo?.(0, true);
      const dur = activePlayer.getDuration?.();
      if (typeof dur === "number" && dur > 0) setDuration(dur);
      if (isPlayingRef.current) {
        activePlayer.playVideo?.();
      }
    } catch {
      // will settle in onStateChange
    }
  }, [isMobile, currentTrack?.videoId]);

  const prefetchUpNextQuietly = useCallback(async (videoId) => {
    if (!videoId || upNextCacheRef.current.has(videoId)) return;
    try {
      const items = await fetchMusicUpNext(videoId);
      upNextCacheRef.current.set(videoId, items);
    } catch {
      // silent prefetch failure is safe to ignore
    }
  }, []);

  const loadUpNext = useCallback(
    async (videoId) => {
      if (!videoId) return;
      if (upNextCacheRef.current.has(videoId)) {
        const cached = upNextCacheRef.current.get(videoId);
        setUpNext(cached);
        setUpNextLoading(false);
        if (cached[0]?.videoId) {
          prefetchUpNextQuietly(cached[0].videoId);
        }
        return;
      }
      setUpNextLoading(true);
      try {
        const items = await fetchMusicUpNext(videoId);
        upNextCacheRef.current.set(videoId, items);
        if (currentTrackRef.current?.videoId === videoId) {
          setUpNext(items);
          if (items[0]?.videoId) {
            prefetchUpNextQuietly(items[0].videoId);
          }
        }
      } catch {
        if (currentTrackRef.current?.videoId === videoId) {
          setUpNext([]);
        }
      } finally {
        if (currentTrackRef.current?.videoId === videoId) {
          setUpNextLoading(false);
        }
      }
    },
    [prefetchUpNextQuietly]
  );

  const loadRelated = useCallback(async (track) => {
    const videoId = track?.videoId;
    if (!videoId) return;
    if (relatedCacheRef.current.has(videoId)) {
      setRelated(relatedCacheRef.current.get(videoId));
      setRelatedLoading(false);
      return;
    }
    setRelatedLoading(true);
    try {
      const items = await fetchMusicRelated(videoId, {
        title: track.title,
        artist: track.artist,
      });
      relatedCacheRef.current.set(videoId, items);
      if (currentTrackRef.current?.videoId === videoId) {
        setRelated(items);
      }
    } catch {
      if (currentTrackRef.current?.videoId === videoId) {
        setRelated([]);
      }
    } finally {
      if (currentTrackRef.current?.videoId === videoId) {
        setRelatedLoading(false);
      }
    }
  }, []);

  const loadLyrics = useCallback(async (videoId) => {
    if (!videoId) return;
    if (lyricsCacheRef.current.has(videoId)) {
      setLyrics(lyricsCacheRef.current.get(videoId));
      setLyricsLoading(false);
      return;
    }
    setLyricsLoading(true);
    try {
      const lines = await fetchMusicLyrics(videoId);
      lyricsCacheRef.current.set(videoId, lines);
      if (currentTrackRef.current?.videoId === videoId) {
        setLyrics(lines);
      }
    } catch {
      if (currentTrackRef.current?.videoId === videoId) {
        setLyrics(null);
      }
    } finally {
      if (currentTrackRef.current?.videoId === videoId) {
        setLyricsLoading(false);
      }
    }
  }, []);

  // Automatically fetch Up Next whenever a new track starts
  useEffect(() => {
    if (!currentTrack?.videoId) return;
    setLyrics(null);
    setRelated([]);
    loadUpNext(currentTrack.videoId);
  }, [currentTrack?.videoId, loadUpNext]);

  // Lazy-fetch Lyrics / Related when the expanded overlay tab is opened
  useEffect(() => {
    if (!expanded || !currentTrack?.videoId) return;
    if (activeTab === "lyrics") {
      loadLyrics(currentTrack.videoId);
    } else if (activeTab === "related") {
      loadRelated(currentTrack);
    }
  }, [expanded, activeTab, currentTrack, loadLyrics, loadRelated]);

  const togglePlay = useCallback(() => {
    if (!currentTrackRef.current) return;
    const player = getActivePlayer();
    if (isPlayingRef.current) {
      try {
        player?.pauseVideo?.();
      } catch {
        // ignore
      }
      setIsPlaying(false);
      setIsBuffering(false);
    } else {
      setIsPlaying(true);
      setIsBuffering(true);
      try {
        player?.unMute?.();
        player?.setVolume?.(100);
        player?.playVideo?.();
      } catch {
        // will start via onReady
      }
    }
  }, [getActivePlayer]);

  const startTrackObject = useCallback(
    (track, { recordHistory = true, keepQueue = false } = {}) => {
      const videoId = extractVideoId(track?.videoId || track?.src);
      if (!videoId) return;

      const prev = currentTrackRef.current;
      if (recordHistory && prev && prev.videoId !== videoId) {
        setHistory((h) => [...h.slice(-24), prev]);
      }

      if (!keepQueue) {
        const cachedNext = upNextCacheRef.current.get(videoId);
        setUpNext(cachedNext || []);
      }

      let isPreloaded = false;

      if (isMobileRef.current) {
        // Reuse existing YouTube player synchronously inside the user tap gesture!
        const player = mobilePlayerRef.current;
        if (player && typeof player.loadVideoById === "function") {
          try {
            player.unMute?.();
            player.setVolume?.(100);
            player.loadVideoById(videoId);
          } catch {
            // fallback remount
            setMobileMountVideoId(videoId);
          }
        } else {
          setMobileMountVideoId(videoId);
        }
      } else {
        isPreloaded = playersMapRef.current.has(videoId);
      }

      setCurrentTrack({
        videoId,
        title: track.title || "Unknown Track",
        artist: track.artist || "",
        poster: track.poster || "",
        href: track.href || "",
        durationSeconds: Number(track.durationSeconds) || 0,
      });
      setCurrentTime(0);
      setDuration(Number(track.durationSeconds) || 0);
      setIsPlaying(true);
      setIsBuffering(isMobileRef.current ? true : !isPreloaded || !warmedIdsRef.current.has(videoId));
    },
    []
  );

  const playTrack = useCallback(
    (track, options = {}) => {
      const videoId = extractVideoId(track?.videoId || track?.src);
      if (!videoId) return;

      if (currentTrackRef.current?.videoId === videoId) {
        togglePlay();
        return;
      }

      startTrackObject(track, options);
    },
    [startTrackObject, togglePlay]
  );

  const playNext = useCallback(() => {
    const queue = upNextRef.current;
    if (queue.length === 0) return false;
    const [nextTrack] = queue;
    startTrackObject(nextTrack, { recordHistory: true, keepQueue: false });
    return true;
  }, [startTrackObject]);

  const playPrevious = useCallback(() => {
    const activePlayer = getActivePlayer();
    if (currentTimeRef.current > 4 && activePlayer) {
      setCurrentTime(0);
      try {
        activePlayer.seekTo(0, true);
        if (!isPlayingRef.current) {
          activePlayer.unMute?.();
          activePlayer.setVolume?.(100);
          activePlayer.playVideo();
          setIsPlaying(true);
        }
      } catch {
        // ignore
      }
      return true;
    }

    const hist = historyRef.current;
    if (hist.length === 0) {
      if (activePlayer) {
        setCurrentTime(0);
        try {
          activePlayer.seekTo(0, true);
        } catch {
          // ignore
        }
      }
      return false;
    }

    const prevTrack = hist[hist.length - 1];
    setHistory((h) => h.slice(0, -1));
    startTrackObject(prevTrack, { recordHistory: false, keepQueue: false });
    return true;
  }, [getActivePlayer, startTrackObject]);

  const seekTo = useCallback(
    (seconds) => {
      const target = Math.max(0, Math.min(seconds, duration || seconds));
      setCurrentTime(target);
      try {
        getActivePlayer()?.seekTo?.(target, true);
      } catch {
        // ignore
      }
    },
    [duration, getActivePlayer]
  );

  const closePlayer = useCallback(() => {
    stopPolling();
    clearWatchdog();

    try {
      mobilePlayerRef.current?.stopVideo?.();
    } catch {
      // ignore
    }
    mobilePlayerRef.current = null;
    setMobileMountVideoId(null);

    for (const [, player] of playersMapRef.current) {
      try {
        player?.stopVideo?.();
      } catch {
        // ignore
      }
    }
    playersMapRef.current.clear();
    warmingIdsRef.current.clear();
    warmedIdsRef.current.clear();
    lastActiveIdRef.current = null;

    setCurrentTrack(null);
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(0);
    setUpNext([]);
    setRelated([]);
    setLyrics(null);
    setHistory([]);
    setExpanded(false);
  }, [stopPolling, clearWatchdog]);

  const openExpanded = useCallback((tab) => {
    if (tab) setActiveTab(tab);
    setExpanded(true);
  }, []);

  const closeExpanded = useCallback(() => {
    setExpanded(false);
  }, []);

  const toggleExpanded = useCallback(() => {
    setExpanded((v) => !v);
  }, []);

  // OS-level Media Session metadata & controls
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist || "CineTrack",
        artwork: currentTrack.poster
          ? [{ src: currentTrack.poster, sizes: "512x512" }]
          : [],
      });
      navigator.mediaSession.setActionHandler("play", () => {
        if (!isPlayingRef.current) togglePlay();
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        if (isPlayingRef.current) togglePlay();
      });
      navigator.mediaSession.setActionHandler("nexttrack", () => {
        playNext();
      });
      navigator.mediaSession.setActionHandler("previoustrack", () => {
        playPrevious();
      });
    } catch {
      // unsupported MediaSession action
    }
  }, [currentTrack, togglePlay, playNext, playPrevious]);

  // Mobile single-player handlers
  const handleMobileReady = useCallback((event) => {
    const player = event.target;
    mobilePlayerRef.current = player;
    const targetId = currentTrackRef.current?.videoId;
    try {
      player.unMute?.();
      player.setVolume?.(100);
      if (isPlayingRef.current) {
        if (targetId && typeof player.getVideoData === "function") {
          const loadedId = player.getVideoData()?.video_id;
          if (loadedId && loadedId !== targetId) {
            player.loadVideoById(targetId);
            return;
          }
        }
        player.playVideo?.();
      }
    } catch {
      // watchdog handles blocked autoplay gracefully
    }
  }, []);

  const handleMobileStateChange = useCallback(
    (event) => {
      // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
      if (event.data === 1) {
        clearWatchdog();
        setIsPlaying(true);
        setIsBuffering(false);
        try {
          event.target.unMute?.();
          event.target.setVolume?.(100);
          const dur = event.target.getDuration?.();
          if (typeof dur === "number" && dur > 0) setDuration(dur);
        } catch {
          // ignore
        }
      } else if (event.data === 3) {
        setIsBuffering(true);
      } else if (event.data === 2) {
        clearWatchdog();
        setIsPlaying(false);
        setIsBuffering(false);
      } else if (event.data === 5) {
        setIsBuffering(false);
      } else if (event.data === 0) {
        clearWatchdog();
        const advanced = playNext();
        if (!advanced) {
          setIsPlaying(false);
          setIsBuffering(false);
          setCurrentTime(0);
        }
      }
    },
    [clearWatchdog, playNext]
  );

  const handleMobileError = useCallback(() => {
    clearWatchdog();
    setIsPlaying(false);
    setIsBuffering(false);
    toast.error("Couldn't play this track");
  }, [clearWatchdog]);

  // Desktop preload-pool handlers
  const handlePlayerReady = useCallback((videoId, event) => {
    const player = event.target;
    playersMapRef.current.set(videoId, player);

    const isActive = currentTrackRef.current?.videoId === videoId;
    if (isActive) {
      warmingIdsRef.current.delete(videoId);
      try {
        player.unMute?.();
        player.setVolume?.(100);
        const dur = player.getDuration?.();
        if (typeof dur === "number" && dur > 0) setDuration(dur);
        if (isPlayingRef.current) {
          player.playVideo?.();
        } else {
          player.pauseVideo?.();
        }
      } catch {
        // autoplay handled by playerVars
      }
      return;
    }

    // Background preload on desktop: silent warm-up once, then pause at 0:00
    if (!warmedIdsRef.current.has(videoId) && !warmingIdsRef.current.has(videoId)) {
      warmingIdsRef.current.add(videoId);
      try {
        player.mute?.();
        player.playVideo?.();
      } catch {
        warmingIdsRef.current.delete(videoId);
      }
    } else {
      try {
        player.mute?.();
        player.pauseVideo?.();
      } catch {
        // ignore
      }
    }
  }, []);

  const handlePlayerStateChange = useCallback(
    (videoId, event) => {
      const isActive = currentTrackRef.current?.videoId === videoId;

      if (!isActive) {
        if (warmingIdsRef.current.has(videoId)) {
          if (event.data === 1) {
            warmingIdsRef.current.delete(videoId);
            warmedIdsRef.current.add(videoId);
            try {
              event.target.pauseVideo?.();
              event.target.seekTo?.(0, true);
              event.target.mute?.();
            } catch {
              // ignore
            }
          }
          return;
        }

        if (event.data === 1) {
          try {
            event.target.mute?.();
            event.target.pauseVideo?.();
          } catch {
            // ignore
          }
        }
        return;
      }

      if (event.data === 1) {
        clearWatchdog();
        warmingIdsRef.current.delete(videoId);
        warmedIdsRef.current.add(videoId);
        setIsPlaying(true);
        setIsBuffering(false);
        try {
          event.target.unMute?.();
          event.target.setVolume?.(100);
          const dur = event.target.getDuration?.();
          if (typeof dur === "number" && dur > 0) setDuration(dur);
        } catch {
          // ignore
        }
      } else if (event.data === 3) {
        setIsBuffering(true);
      } else if (event.data === 2) {
        clearWatchdog();
        setIsPlaying(false);
        setIsBuffering(false);
      } else if (event.data === 5) {
        setIsBuffering(false);
      } else if (event.data === 0) {
        clearWatchdog();
        const advanced = playNext();
        if (!advanced) {
          setIsPlaying(false);
          setIsBuffering(false);
          setCurrentTime(0);
        }
      }
    },
    [clearWatchdog, playNext]
  );

  const handlePlayerError = useCallback(
    (videoId) => {
      warmingIdsRef.current.delete(videoId);
      if (currentTrackRef.current?.videoId !== videoId) return;
      clearWatchdog();
      setIsPlaying(false);
      setIsBuffering(false);
      toast.error("Couldn't play this track");
    },
    [clearWatchdog]
  );

  const isTrackActive = useCallback(
    (videoId) => Boolean(videoId && currentTrack?.videoId === extractVideoId(videoId)),
    [currentTrack?.videoId]
  );

  const isTrackPlaying = useCallback(
    (videoId) => isTrackActive(videoId) && isPlaying,
    [isTrackActive, isPlaying]
  );

  const isTrackBuffering = useCallback(
    (videoId) => isTrackActive(videoId) && isPlaying && isBuffering,
    [isTrackActive, isPlaying, isBuffering]
  );

  const hasNext = upNext.length > 0;
  const hasPrev = history.length > 0 || currentTime > 4;

  const value = useMemo(
    () => ({
      currentTrack,
      isPlaying,
      isBuffering,
      currentTime,
      duration,
      upNext,
      upNextLoading,
      related,
      relatedLoading,
      lyrics,
      lyricsLoading,
      hasNext,
      hasPrev,
      expanded,
      activeTab,
      setActiveTab,
      openExpanded,
      closeExpanded,
      toggleExpanded,
      playTrack,
      playNext,
      playPrevious,
      togglePlay,
      seekTo,
      closePlayer,
      isTrackActive,
      isTrackPlaying,
      isTrackBuffering,
    }),
    [
      currentTrack,
      isPlaying,
      isBuffering,
      currentTime,
      duration,
      upNext,
      upNextLoading,
      related,
      relatedLoading,
      lyrics,
      lyricsLoading,
      hasNext,
      hasPrev,
      expanded,
      activeTab,
      openExpanded,
      closeExpanded,
      toggleExpanded,
      playTrack,
      playNext,
      playPrevious,
      togglePlay,
      seekTo,
      closePlayer,
      isTrackActive,
      isTrackPlaying,
      isTrackBuffering,
    ]
  );

  const shouldRenderContainer = isMobile ? Boolean(mobileMountVideoId) : poolVideoIds.length > 0;

  return (
    <MusicPlayerContext.Provider value={value}>
      {children}
      {shouldRenderContainer && (
        <div
          style={{
            position: "fixed",
            bottom: 0,
            right: 0,
            width: "200px",
            height: "200px",
            overflow: "hidden",
            opacity: 0.001,
            pointerEvents: "none",
            zIndex: -1,
          }}
          aria-hidden="true"
        >
          {isMobile ? (
            <YouTube
              videoId={mobileMountVideoId}
              opts={ACTIVE_PLAYER_OPTS}
              onReady={handleMobileReady}
              onStateChange={handleMobileStateChange}
              onError={handleMobileError}
            />
          ) : (
            poolVideoIds.map((vid) => (
              <PreloadedYouTubePlayer
                key={vid}
                videoId={vid}
                opts={PRELOAD_PLAYER_OPTS}
                onReady={handlePlayerReady}
                onStateChange={handlePlayerStateChange}
                onError={handlePlayerError}
              />
            ))
          )}
        </div>
      )}
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer() {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error("useMusicPlayer must be used inside MusicPlayerProvider");
  }
  return ctx;
}
