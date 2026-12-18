// Test desktopCapturer sources
import { app, desktopCapturer } from 'electron';

app.whenReady().then(async () => {
  const sources = await desktopCapturer.getSources({ types: ['screen'] });
  console.log('=== Desktop Capturer Sources ===');
  sources.forEach((s, idx) => {
    console.log(`Source [${idx}]: ID=${s.id}, Name=${s.name}`);
  });
  app.quit();
});
