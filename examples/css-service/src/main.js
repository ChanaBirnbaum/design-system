// The tokens (light + [data-theme="dark"]) and the Figma font, once, at the entry point.
import '@ips/design-tokens/css/tokens.css';
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
import './styles.css';

// Light / dark: one attribute on <html>. No library needed:
const button = document.getElementById('theme');
button.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  button.textContent = dark ? 'מצב בהיר' : 'מצב כהה';
});
