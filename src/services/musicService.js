import client from "./client";

export const fetchMusicUpNext = async (videoId) => {
  const { data } = await client.get(`/music/upnext/${encodeURIComponent(videoId)}`);
  return data.items || [];
};

export const fetchMusicRelated = async (videoId, { title = "", artist = "" } = {}) => {
  const { data } = await client.get(`/music/related/${encodeURIComponent(videoId)}`, {
    params: {
      title: title || undefined,
      artist: artist || undefined,
    },
  });
  return data.items || [];
};

export const fetchMusicLyrics = async (videoId) => {
  const { data } = await client.get(`/music/lyrics/${encodeURIComponent(videoId)}`);
  return Array.isArray(data.lines) ? data.lines : null;
};
