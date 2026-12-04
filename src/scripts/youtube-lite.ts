// src/scripts/youtube-lite.ts — swaps a .yt-lite thumbnail for the real player on click.
for (const fig of document.querySelectorAll<HTMLElement>('.yt-lite')) {
  const button = fig.querySelector<HTMLButtonElement>('.yt-lite-button');
  button?.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(fig.dataset.ytId ?? '')}?autoplay=1&rel=0`;
    iframe.title = fig.dataset.ytTitle ?? 'YouTube video';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.className = 'yt-lite-frame';
    button.replaceWith(iframe);
    iframe.focus();
  }, { once: true });
}
