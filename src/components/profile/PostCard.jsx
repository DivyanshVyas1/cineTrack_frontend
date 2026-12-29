import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import PostOwnerToolbar from "../post/PostOwnerToolbar";
import { buildTitleLink } from "../../utils/titleLink";
import { extractVideoId, useMusicPlayer } from "../../app/providers/MusicPlayerProvider";

function StarRating({ rating }) {
  const r = parseFloat(rating) || 0;
  const filled = Math.round(r / 2); // out of 5
  return (
    <span style={{ display: "inline-flex", gap: "1px" }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width="11" height="11" viewBox="0 0 24 24" fill={i < filled ? "#fbbf24" : "rgba(255,255,255,0.2)"} stroke="none">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </span>
  );
}

function PostCard({ post, canEdit, onChanged, isWatchlist = false }) {
  const [hovered, setHovered] = useState(false);
  const { playTrack, isTrackPlaying, isTrackBuffering } = useMusicPlayer();

  const title = post.title || post.movie?.title;
  const poster = post.poster || post.movie?.poster;
  const artist = post.artistName || post.movie?.artistName || "";
  const rating = post.rating;
  const year = post.year || post.movie?.year;
  const durationSeconds = post.duration || post.movie?.duration || 0;
  const type = post.type || post.movie?.type;
  const isMusic = type === "music";

  const rawAudioSrc =
    post.youtubeVideoId ||
    post.movie?.youtubeVideoId ||
    post.previewUrl ||
    post.movie?.previewUrl ||
    (isMusic ? post.externalId || post.movie?.externalId : "");
  const videoId = isMusic ? extractVideoId(rawAudioSrc) : "";
  const isPlaying = isTrackPlaying(videoId);
  const isBuffering = isTrackBuffering(videoId);
  const titleHref = buildTitleLink(post);

  const ratingColor =
    rating >= 8.5 ? "#4ade80" :
    rating >= 7   ? "#fbbf24" :
    rating >= 5   ? "#fb923c" :
                    "#f87171";

  const handlePlayClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    playTrack({
      videoId,
      title,
      artist,
      poster,
      href: titleHref,
      durationSeconds,
    });
  };

  return (
    <motion.article
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      whileHover={{ y: -4, scale: 1.02 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      style={{
        position: "relative",
        borderRadius: "10px",
        overflow: "hidden",
        aspectRatio: "2/3",
        display: "block",
        cursor: "pointer",
        boxShadow: isPlaying
          ? "0 12px 32px rgba(255,42,133,0.35), 0 0 0 2px var(--accent-1, #ff2a85)"
          : hovered
            ? "0 16px 40px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08)"
            : "0 4px 16px rgba(0,0,0,0.4)",
        transition: "box-shadow 0.2s ease",
      }}
    >
      <Link to={titleHref} style={{ display: "block", width: "100%", height: "100%" }}>
        {/* Poster image */}
        {poster ? (
          <img
            src={poster}
            alt={title}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
              transition: "transform 0.35s ease",
              transform: hovered ? "scale(1.06)" : "scale(1)",
            }}
          />
        ) : (
          <div style={{
            width: "100%", height: "100%",
            background: "linear-gradient(135deg, #1a1a2e, #16213e)",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "var(--text-secondary)", textAlign: "center", padding: "1rem",
            boxSizing: "border-box", fontSize: "0.85rem", fontWeight: "600",
          }}>
            {title}
          </div>
        )}

        {/* Always-visible rating badge */}
        {!isWatchlist && rating != null && (
          <div style={{
            position: "absolute", top: "8px", left: "8px",
            background: "rgba(0,0,0,0.75)",
            backdropFilter: "blur(6px)",
            border: `1px solid ${ratingColor}44`,
            color: ratingColor,
            padding: "3px 7px",
            borderRadius: "6px",
            fontSize: "0.78rem",
            fontWeight: "800",
            display: "flex", alignItems: "center", gap: "3px",
            letterSpacing: "0.02em",
          }}>
            <span style={{ fontSize: "0.7rem" }}>★</span>
            {rating.toFixed(1)}
          </div>
        )}

        {/* Always-visible bottom title overlay for music cards */}
        {isMusic && (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              background: hovered
                ? "linear-gradient(to top, rgba(0,0,0,0.92) 45%, rgba(0,0,0,0.35) 78%, transparent 100%)"
                : "linear-gradient(to top, rgba(0,0,0,0.88) 35%, rgba(0,0,0,0.3) 75%, transparent 100%)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              padding: "22px 10px 10px",
              transition: "background 0.18s ease",
            }}
          >
            <div style={{
              fontSize: "0.72rem",
              fontWeight: "800",
              color: "#fff",
              lineHeight: 1.3,
              textShadow: "0 1px 4px rgba(0,0,0,0.9)",
              wordBreak: "break-word",
              display: "-webkit-box",
              WebkitLineClamp: hovered ? 3 : 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}>
              {title}
            </div>
            <AnimatePresence>
              {hovered && (!isWatchlist && rating != null || year) && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.15 }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px", marginTop: "4px" }}
                >
                  {!isWatchlist && rating != null && <StarRating rating={rating} />}
                  {year && (
                    <span style={{ fontSize: "0.62rem", color: "rgba(255,255,255,0.45)", marginLeft: "auto", flexShrink: 0 }}>
                      {year}
                    </span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Hover overlay with title + meta (non-music cards) */}
        {!isMusic && (
          <AnimatePresence>
            {hovered && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                style={{
                  position: "absolute", inset: 0,
                  background: "linear-gradient(to top, rgba(0,0,0,0.92) 40%, rgba(0,0,0,0.2) 70%, transparent 100%)",
                  display: "flex", flexDirection: "column", justifyContent: "flex-end",
                  padding: "10px 10px 12px",
                }}
              >
                <div style={{
                  fontSize: "0.72rem",
                  fontWeight: "800",
                  color: "#fff",
                  lineHeight: 1.3,
                  marginBottom: "4px",
                  textShadow: "0 1px 4px rgba(0,0,0,0.8)",
                  wordBreak: "break-word",
                }}>
                  {title}
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
                  {!isWatchlist && rating != null && <StarRating rating={rating} />}
                  {year && (
                    <span style={{ fontSize: "0.62rem", color: "rgba(255,255,255,0.45)", marginLeft: "auto", flexShrink: 0 }}>
                      {year}
                    </span>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </Link>

      {/* Play / Pause button for music cards */}
      {isMusic && videoId && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 3,
          }}
        >
          <motion.button
            type="button"
            onClick={handlePlayClick}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.94 }}
            aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
            title={isPlaying ? "Pause" : "Play"}
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "50%",
              background: isPlaying ? "var(--accent-1, #ff2a85)" : "rgba(0,0,0,0.68)",
              backdropFilter: "blur(8px)",
              border: isPlaying
                ? "1px solid rgba(255,255,255,0.45)"
                : "1px solid rgba(255,255,255,0.28)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              padding: 0,
              boxShadow: isPlaying
                ? "0 6px 20px rgba(255,42,133,0.55)"
                : "0 6px 18px rgba(0,0,0,0.55)",
              transition: "background 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease",
            }}
          >
            {isPlaying && isBuffering ? (
              <motion.svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.85, ease: "linear" }}
              >
                <path d="M12 3a9 9 0 1 0 9 9" />
              </motion.svg>
            ) : isPlaying ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: "2px" }}>
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </motion.button>
        </div>
      )}

      {/* Edit toolbar */}
      {canEdit && (
        <div style={{
          position: "absolute", top: "6px", right: "6px",
          zIndex: 4,
          background: "rgba(0,0,0,0.65)",
          backdropFilter: "blur(6px)",
          borderRadius: "6px", padding: "2px",
          border: "1px solid rgba(255,255,255,0.08)",
        }}>
          <PostOwnerToolbar post={post} onChanged={onChanged} menuOnly />
        </div>
      )}
    </motion.article>
  );
}

export default PostCard;
