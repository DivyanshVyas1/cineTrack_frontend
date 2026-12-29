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

const PRELOAD_PLAYER_OPTS = {
  height: "0",
  width: "0",
  playerVars: {
    autoplay: 0,
    controls: 0,
    playsinline: 1,
  },
};

const PreloadedYouTubePlayer = memo(function PreloadedYouTubePlayer({
  videoId,
  onReady,
  onStateChange,
  onError,
}) {
  return (
    <YouTube
      videoId={videoId}
      opts={PRELOAD_PLAYER_OPTS}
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
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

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

  // Multi-iframe preload pool: videoId -> YT.Player instance
  const playersMapRef = useRef(new Map());
  const warmingIdsRef = useRef(new Set());
  const warmedIdsRef = useRef(new Set());
  const lastActiveIdRef = useRef(null);

  const pollRef = useRef(null);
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
    const id = currentTrackRef.current?.videoId;
    if (!id) return null;
    return playersMapRef.current.get(id) || null;
  }, []);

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

  // Compute the active preload window: current + next 2 + prev 2
  const poolVideoIds = useMemo(() => {
    if (!currentTrack?.videoId) return [];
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
  }, [currentTrack?.videoId, upNext, history]);

  // Remove stale player refs when they leave the preload window
  useEffect(() => {
    const allowed = new Set(poolVideoIds);
    for (const [id] of playersMapRef.current) {
      if (!allowed.has(id)) {
        playersMapRef.current.delete(id);
        warmingIdsRef.current.delete(id);
        warmedIdsRef.current.delete(id);
      }
    }
  }, [poolVideoIds]);

  // Pause/mute all background players & immediately start active preloaded player on switch
  useEffect(() => {
    const activeId = currentTrack?.videoId || null;
    if (!activeId) {
      lastActiveIdRef.current = null;
      return;
    }

    // Silence every non-active iframe in the pool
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

    // Cancel any ongoing silent warm-up for the newly selected track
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
  }, [currentTrack?.videoId]);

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

      const isPreloaded = playersMapRef.current.has(videoId);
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
      setIsBuffering(!isPreloaded || !warmedIdsRef.current.has(videoId));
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
  }, [stopPolling]);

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

    // Background preload: silently warm up the audio buffer once, then pause at 0:00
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
        // Finish silent warm-up immediately once the opening audio chunk begins playing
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

        // Guard: keep non-active iframes strictly paused & silent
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

      // Active track state handling
      // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
      if (event.data === 1) {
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
        setIsPlaying(false);
        setIsBuffering(false);
      } else if (event.data === 0) {
        const advanced = playNext();
        if (!advanced) {
          setIsPlaying(false);
          setIsBuffering(false);
          setCurrentTime(0);
        }
      }
    },
    [playNext]
  );

  const handlePlayerError = useCallback((videoId) => {
    warmingIdsRef.current.delete(videoId);
    if (currentTrackRef.current?.videoId !== videoId) {
      // Silently ignore preload errors for tracks not currently playing
      return;
    }
    setIsPlaying(false);
    setIsBuffering(false);
    toast.error("Couldn't play this track");
  }, []);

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

  return (
    <MusicPlayerContext.Provider value={value}>
      {children}
      {poolVideoIds.length > 0 && (
        <div
          style={{
            position: "fixed",
            width: 0,
            height: 0,
            overflow: "hidden",
            opacity: 0,
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          {poolVideoIds.map((vid) => (
            <PreloadedYouTubePlayer
              key={vid}
              videoId={vid}
              onReady={handlePlayerReady}
              onStateChange={handlePlayerStateChange}
              onError={handlePlayerError}
            />
          ))}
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
