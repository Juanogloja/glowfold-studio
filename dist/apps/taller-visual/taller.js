'use strict';
const shareButton = document.querySelector('.share');
const notice = document.querySelector('.toast');
let noticeTimer;
const cleanUrl = () => {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  return url.href;
};
const flash = (message, url) => {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.hidden = false;
  if (url) {
    const link = document.createElement('a');
    link.href = url;
    link.textContent = url;
    notice.append(link);
  } else {
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 4000);
  }
};
shareButton.hidden = false;
shareButton.addEventListener('click', async () => {
  const url = cleanUrl();
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Glowfold Studio · Juano Labs', url });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    flash('Link copied.');
  } catch {
    flash('Copy this link: ', url);
  }
});
