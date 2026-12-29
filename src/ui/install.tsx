import app from '../../app.config.json';
import { Face, Icon } from './kit';

/** What Safari shows: how to put the app on the Home Screen. Data typed in a Safari tab does not carry over, so this comes first. */
export const Install = ({ onSkip }: { onSkip: () => void }) => (
  <div class="screen setup safe">
    <main class="pad form install">
      <div class="split"><h1>Get {app.name} on your iPhone</h1><Face mood="chill" size={92} /></div>
      <p>No App Store, no download bar, no drama. 10 seconds, tops.</p>
      <ol>
        <li><b>1</b><span><strong>Tap <i class="dots" aria-hidden="true">•••</i> by the address bar, then Share</strong><small>No three dots? Tap <Icon n="share" s={18} /> at the bottom.</small></span></li>
        <li><b>2</b><span><strong>Scroll down, tap Add to Home Screen</strong><small>If you can’t see it, tap View More or Edit Actions.</small></span></li>
        <li><b>3</b><span><strong>Leave Open as Web App on, tap Add</strong><small>Then open it from your Home Screen, not from here.</small></span></li>
      </ol>
      <div class="foot"><p class="center">Opened this inside Instagram or another app? Open it in Safari first.</p><button type="button" class="link onDark" onClick={onSkip}>Just let me look around</button></div>
    </main>
  </div>
);
