import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "react-toastify";
import { useMusicPlayer } from "../../app/providers/MusicPlayerProvider";
import { useAuth } from "../../services/useAuth";
import { createPost, togglePostFavorite } from "../../services/postService";
import { getApiErrorMessage } from "../../services/client";
import RatingSlider from "../ui/RatingSlider";
import { formatDuration } from "../../utils/titleLink";

function TrackRow({ track, isActive, isPlaying, onSelect }) {
  const [imgFailed, setImgFailed] = useState(false);
  const durationLabel = track.durationLabel || formatDuration(track.durationSeconds);

  useEffect(() => {
    setImgFailed(false);
  }, [track.poster]);

  return (
    <button
      type="button"
      className={`ytm-track-row${isActive ? " ytm-track-row--active" : ""}`}
      onClick={() => onSelect(track)}
    >
      <div className="ytm-track-thumb-wrap">
        {track.poster && !imgFailed ? (
          <img
            src={track.poster}
            alt={track.title}
            className="ytm-track-thumb"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span aria-hidden="true">🎵</span>
        )}
        {isActive && (
          <div className="ytm-track-playing-scrim">
            {isPlaying ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" style={{ marginLeft: "2px" }}>
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </div>
        )}
      </div>

      <div className="ytm-track-meta">
        <div className="ytm-track-name">{track.title}</div>
        <div className="ytm-track-artist">{track.artist || "Unknown artist"}</div>
      </div>

      {durationLabel && <span className="ytm-track-duration">{durationLabel}</span>}
    </button>
  );
}

const TABS = [
  { id: "upnext", label: "Up Next" },
  { id: "lyrics", label: "Lyrics" },
  { id: "related", label: "Related" },
];

function ExpandedMusicPlayer() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    currentTrack,
    isPlaying,
    duration,
    upNext,
    upNextLoading,
    related,
    relatedLoading,
    lyrics,
    lyricsLoading,
    expanded,
    activeTab,
    setActiveTab,
    closeExpanded,
    playTrack,
    isTrackActive,
  } = useMusicPlayer();

  const [artFailed, setArtFailed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [rating, setRating] = useState(8);
  const [note, setNote] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setArtFailed(false);
    setPostOpen(false);
    setRating(8);
    setNote("");
    setIsFavorite(false);
  }, [currentTrack?.videoId]);

  useEffect(() => {
    if (!expanded) setIsFullscreen(false);
  }, [expanded]);

  // Lock page scroll and handle Escape key while open
  useEffect(() => {
    if (!expanded) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (postOpen) setPostOpen(false);
        else if (isFullscreen) setIsFullscreen(false);
        else closeExpanded();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded, postOpen, isFullscreen, closeExpanded]);

  const handleOpenPostModal = () => {
    if (!isAuthenticated) {
      closeExpanded();
      toast.info("Sign in to post songs to your page");
      navigate("/login");
      return;
    }
    setPostOpen(true);
  };

  const handlePostSubmit = async (e) => {
    e.preventDefault();
    if (!currentTrack || submitting) return;
    setSubmitting(true);
    try {
      const created = await createPost({
        type: "music",
        title: currentTrack.title,
        externalId: currentTrack.videoId,
        artistName: currentTrack.artist || "",
        previewUrl: currentTrack.videoId,
        youtubeVideoId: currentTrack.videoId,
        youtubeUrl: `https://music.youtube.com/watch?v=${currentTrack.videoId}`,
        duration: Math.round(duration || currentTrack.durationSeconds || 0),
        genres: [],
        poster: currentTrack.poster || "",
        rating,
        note: note.trim(),
      });

      if (isFavorite && created?._id) {
        try {
          await togglePostFavorite(created._id);
        } catch {
          // post succeeded even if favorite toggle failed
        }
      }

      toast.success("Posted to your page!");
      setPostOpen(false);
      setNote("");
      setIsFavorite(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to post song"));
    } finally {
      setSubmitting(false);
    }
  };

  const artOverlayControls = (
    <div className="ytm-art-controls" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="ytm-art-ctrl-btn"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsFullscreen(false);
          closeExpanded();
        }}
        aria-label="Minimize player"
        title="Minimize to mini-player"
      >
        {/* Minimize / dock-in-corner icon */}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11V7a2 2 0 0 0-2-2h-7" />
          <path d="M3 13v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
          <rect x="13" y="12" width="5" height="4" rx="1" />
          <path d="M3 3l6 6" />
          <path d="M9 4v5H4" />
        </svg>
      </button>

      <button
        type="button"
        className="ytm-art-ctrl-btn"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsFullscreen((v) => !v);
        }}
        aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen cover"}
        title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
      >
        {isFullscreen ? (
          /* Exit fullscreen corners */
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 3v3a2 2 0 0 1-2 2H3" />
            <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
            <path d="M3 16h3a2 2 0 0 1 2 2v3" />
            <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
          </svg>
        ) : (
          /* Fullscreen corners */
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </svg>
        )}
      </button>
    </div>
  );

  const artContent = (
    <>
      {currentTrack?.poster && !artFailed ? (
        <img
          src={currentTrack.poster}
          alt={currentTrack.title}
          className="ytm-art-img"
          onError={() => setArtFailed(true)}
        />
      ) : (
        <div className="ytm-art-fallback" aria-hidden="true">
          🎵
        </div>
      )}
      {currentTrack?.href && <span className="ytm-art-hover-hint">Open song page ↗</span>}
    </>
  );

  return (
    <AnimatePresence>
      {expanded && currentTrack && (
        <motion.section
          className={`ytm-overlay${isFullscreen ? " ytm-overlay--fullscreen" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="Expanded music player"
          initial={{ y: "100%", opacity: 0.6 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0.6 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {currentTrack.poster && !artFailed && (
            <div
              className="ytm-overlay-backdrop"
              style={{ backgroundImage: `url(${currentTrack.poster})` }}
              aria-hidden="true"
            />
          )}

          {/* Top Bar */}
          <div className="ytm-overlay-header">
            <div className="ytm-queue-title" style={{ fontSize: "0.85rem", opacity: 0.85 }}>
              Now Playing
            </div>
            <div className="ytm-header-actions">
              <button
                type="button"
                className="ytm-header-btn ytm-header-btn--primary"
                onClick={handleOpenPostModal}
                title="Post this song to your page with a rating"
              >
                + Post to page
              </button>
              {currentTrack.href && (
                <Link
                  to={currentTrack.href}
                  className="ytm-header-btn"
                  onClick={closeExpanded}
                  title="Open song page"
                >
                  Song Page
                </Link>
              )}
              <button
                type="button"
                className="ytm-header-btn ytm-icon-btn"
                onClick={closeExpanded}
                aria-label="Minimize player"
                title="Minimize"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            </div>
          </div>

          {/* Main 2-column YouTube Music layout */}
          <div className="ytm-body">
            {/* Left: Large Clickable Album Art */}
            <div className="ytm-art-panel">
              {currentTrack.href ? (
                <div className="ytm-art-frame ytm-art-link">
                  <Link
                    to={currentTrack.href}
                    onClick={() => {
                      setIsFullscreen(false);
                      closeExpanded();
                    }}
                    title="Open song page"
                    aria-label={`Open ${currentTrack.title} page`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "100%",
                      height: "100%",
                      textDecoration: "none",
                      color: "inherit",
                    }}
                  >
                    {artContent}
                  </Link>
                  {artOverlayControls}
                </div>
              ) : (
                <div className="ytm-art-frame">
                  {artContent}
                  {artOverlayControls}
                </div>
              )}
            </div>

            {/* Right: Tabs (UP NEXT | LYRICS | RELATED) */}
            {!isFullscreen && (
              <div className="ytm-side-panel">
              <div className="ytm-tabs" role="tablist">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t.id}
                    className={`ytm-tab${activeTab === t.id ? " ytm-tab--active" : ""}`}
                    onClick={() => setActiveTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="ytm-tab-content">
                {activeTab === "upnext" && (
                  <>
                    <div className="ytm-queue-header">
                      <div>
                        <div className="ytm-queue-sub">Playing now</div>
                        <div className="ytm-queue-title">Up Next Radio</div>
                      </div>
                    </div>

                    <TrackRow
                      track={{
                        ...currentTrack,
                        durationSeconds: duration || currentTrack.durationSeconds,
                      }}
                      isActive={true}
                      isPlaying={isPlaying}
                      onSelect={(t) => playTrack(t)}
                    />

                    {upNextLoading ? (
                      <div className="ytm-state-msg">Finding next songs...</div>
                    ) : upNext.length === 0 ? (
                      <div className="ytm-state-msg">No suggestions available for this track.</div>
                    ) : (
                      upNext.map((track) => (
                        <TrackRow
                          key={track.videoId}
                          track={track}
                          isActive={isTrackActive(track.videoId)}
                          isPlaying={isTrackActive(track.videoId) && isPlaying}
                          onSelect={(t) => playTrack(t)}
                        />
                      ))
                    )}
                  </>
                )}

                {activeTab === "lyrics" && (
                  <>
                    {lyricsLoading ? (
                      <div className="ytm-state-msg">Loading lyrics...</div>
                    ) : !lyrics || lyrics.length === 0 ? (
                      <div className="ytm-state-msg">Lyrics aren't available for this song.</div>
                    ) : (
                      <div className="ytm-lyrics">
                        {lyrics.map((line, idx) => (
                          <p key={idx}>{line || "\u00A0"}</p>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {activeTab === "related" && (
                  <>
                    {relatedLoading ? (
                      <div className="ytm-state-msg">Loading related songs...</div>
                    ) : related.length === 0 ? (
                      <div className="ytm-state-msg">No related songs found.</div>
                    ) : (
                      related.map((track) => (
                        <TrackRow
                          key={track.videoId}
                          track={track}
                          isActive={isTrackActive(track.videoId)}
                          isPlaying={isTrackActive(track.videoId) && isPlaying}
                          onSelect={(t) => playTrack(t)}
                        />
                      ))
                    )}
                  </>
                )}
              </div>
              </div>
            )}
          </div>

          {/* Quick "Post to your page" modal */}
          <AnimatePresence>
            {postOpen && (
              <motion.div
                className="ytm-post-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => !submitting && setPostOpen(false)}
              >
                <motion.form
                  className="ytm-post-modal"
                  initial={{ scale: 0.94, opacity: 0, y: 12 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.94, opacity: 0, y: 12 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handlePostSubmit}
                >
                  <div className="ytm-post-head">
                    <strong style={{ fontSize: "1rem" }}>Post to your page</strong>
                    <button
                      type="button"
                      className="ytm-header-btn ytm-icon-btn"
                      onClick={() => setPostOpen(false)}
                      disabled={submitting}
                      aria-label="Close"
                    >
                      ×
                    </button>
                  </div>

                  <div className="ytm-post-song">
                    {currentTrack.poster && !artFailed ? (
                      <img src={currentTrack.poster} alt={currentTrack.title} />
                    ) : (
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "6px",
                          background: "#1c1c28",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        🎵
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="ytm-track-name">{currentTrack.title}</div>
                      <div className="ytm-track-artist">{currentTrack.artist || "Music"}</div>
                    </div>
                  </div>

                  <RatingSlider value={rating} onChange={setRating} compact={false} />

                  <textarea
                    className="ytm-post-textarea"
                    placeholder="Write a short thought about this song (optional)..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={1000}
                  />

                  <div className="ytm-post-options">
                    <button
                      type="button"
                      className={`ytm-post-pill${isFavorite ? " ytm-post-pill--active" : ""}`}
                      onClick={() => setIsFavorite((v) => !v)}
                    >
                      {isFavorite ? "★ Favourited" : "☆ Favourite"}
                    </button>
                  </div>

                  <div className="ytm-post-actions">
                    <button
                      type="button"
                      className="ytm-header-btn"
                      onClick={() => setPostOpen(false)}
                      disabled={submitting}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="ytm-header-btn ytm-header-btn--primary"
                      disabled={submitting}
                      style={{ padding: "0.45rem 1.15rem" }}
                    >
                      {submitting ? "Posting…" : "Post song"}
                    </button>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

export default ExpandedMusicPlayer;
