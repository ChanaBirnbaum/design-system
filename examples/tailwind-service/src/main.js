import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
import './main.css';
import { setColorScheme } from '@ips/design-tokens/runtime';

// Light / dark: one attribute on <html>; every --ips-* variable (and so every utility) follows.
const button = document.getElementById('theme');
button.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  setColorScheme(dark ? 'dark' : 'light');
  button.textContent = dark ? 'מצב בהיר' : 'מצב כהה';
});
