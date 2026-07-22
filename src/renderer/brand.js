export const BRAND_HTML = `
  <div class="brand">
    <div class="logo-wrap">
      <img class="logo-img" alt="Logo" />
      <div class="logo-placeholder">
        <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.5" width="26" height="26">
          <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.955 11.955 0 003 10c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.57-.598-3.75h-.152c-3.196 0-6.1-1.249-8.25-3.286z" />
        </svg>
      </div>
    </div>
    <span class="brand-name">Internal OTP</span>
  </div>
`;

export function setupLogo(root) {
  const img = root.querySelector('.logo-img');
  const placeholder = root.querySelector('.logo-placeholder');
  if (!img) return;
  img.addEventListener('load', () => {
    img.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
  });
  img.src = './logo.png';
}
