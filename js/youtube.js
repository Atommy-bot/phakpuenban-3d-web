// YouTube IFrame Player integration for:
// 1) Background Music (default: https://youtu.be/inmtIsvuLQ0?si=bxyqh-r0abdpqMBa) with volume slider & custom URL
// 2) Optional Arena Video Screen (paste any YouTube link in Pause menu to fill board ambiance)

export const DEFAULT_BGM_URL = 'https://youtu.be/inmtIsvuLQ0?si=bxyqh-r0abdpqMBa';
export const DEFAULT_BGM_ID = 'inmtIsvuLQ0';

export function extractYouTubeId(input) {
  if (!input) return null;
  const trimmed = String(input).trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (url.searchParams.has('v')) {
      const id = url.searchParams.get('v');
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    const parts = url.pathname.split('/').filter(Boolean);
    const idx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
    if (idx !== -1 && parts[idx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[idx + 1])) {
      return parts[idx + 1];
    }
  } catch {}
  return null;
}

class YouTubeController {
  constructor() {
    this.apiReady = false;
    this.apiLoading = false;
    this.readyCallbacks = [];

    this.bgmPlayer = null;
    this.bgmVideoId = DEFAULT_BGM_ID;
    this.bgmVolume = 55; // 0..100
    this.bgmMuted = false;
    this.bgmWantsPlay = false;

    this.arenaVideoId = null;
  }

  loadAPI() {
    if (this.apiReady) return Promise.resolve();
    return new Promise((resolve) => {
      this.readyCallbacks.push(resolve);
      if (this.apiLoading) return;
      this.apiLoading = true;

      if (window.YT && window.YT.Player) {
        this.onAPIReady();
        return;
      }

      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prev) prev();
        this.onAPIReady();
      };

      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    });
  }

  onAPIReady() {
    this.apiReady = true;
    const cbs = this.readyCallbacks.splice(0);
    cbs.forEach((fn) => fn());
  }

  async initBGM(hostElementId = 'yt-bgm-host') {
    await this.loadAPI();
    if (this.bgmPlayer) return;

    this.bgmPlayer = new window.YT.Player(hostElementId, {
      height: '10',
      width: '10',
      videoId: this.bgmVideoId,
      playerVars: {
        autoplay: 0,
        controls: 0,
        loop: 1,
        playlist: this.bgmVideoId,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: (e) => {
          e.target.setVolume(this.bgmMuted ? 0 : this.bgmVolume);
          if (this.bgmWantsPlay && !this.bgmMuted) {
            try { e.target.playVideo(); } catch {}
          }
        },
        onStateChange: (e) => {
          // Ensure seamless infinite looping
          if (e.data === window.YT.PlayerState.ENDED && !this.bgmMuted) {
            try { e.target.playVideo(); } catch {}
          }
        },
      },
    });
  }

  startOnUserGesture() {
    this.bgmWantsPlay = true;
    if (this.bgmMuted) return;
    if (this.bgmPlayer && typeof this.bgmPlayer.playVideo === 'function') {
      try {
        this.bgmPlayer.setVolume(this.bgmVolume);
        this.bgmPlayer.playVideo();
      } catch {}
    } else {
      this.initBGM();
    }
  }

  setVolume(vol0to100) {
    this.bgmVolume = Math.max(0, Math.min(100, Math.round(vol0to100)));
    if (this.bgmPlayer && typeof this.bgmPlayer.setVolume === 'function') {
      try {
        this.bgmPlayer.setVolume(this.bgmMuted ? 0 : this.bgmVolume);
        if (!this.bgmMuted && this.bgmVolume > 0 && this.bgmWantsPlay) {
          this.bgmPlayer.playVideo();
        }
      } catch {}
    }
  }

  toggleMute() {
    this.bgmMuted = !this.bgmMuted;
    if (this.bgmPlayer && typeof this.bgmPlayer.setVolume === 'function') {
      try {
        if (this.bgmMuted) {
          this.bgmPlayer.pauseVideo();
        } else {
          this.bgmPlayer.setVolume(this.bgmVolume);
          this.bgmPlayer.playVideo();
        }
      } catch {}
    }
    return !this.bgmMuted; // true if playing
  }

  changeBGMUrl(urlOrId) {
    const id = extractYouTubeId(urlOrId);
    if (!id) return { ok: false, msg: 'ลิงก์ YouTube ไม่ถูกต้องครับ' };
    this.bgmVideoId = id;
    this.bgmMuted = false;
    this.bgmWantsPlay = true;

    if (this.bgmPlayer && typeof this.bgmPlayer.loadPlaylist === 'function') {
      try {
        this.bgmPlayer.loadPlaylist({ playlist: [id], index: 0 });
        this.bgmPlayer.setLoop(true);
        this.bgmPlayer.setVolume(this.bgmVolume);
      } catch {}
    } else {
      this.initBGM();
    }
    return { ok: true, id };
  }

  // Build clean embed iframe URL for the Arena Cinema Screen (muted by default so it doesn't clash with BGM, user can unmute inside player)
  buildArenaEmbedUrl(urlOrId) {
    const id = extractYouTubeId(urlOrId);
    if (!id) return null;
    this.arenaVideoId = id;
    return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&rel=0&playsinline=1`;
  }
}

export const youtubePlayer = new YouTubeController();
