import type { ComponentChildren } from 'preact';
import app from '../../app.config.json';
import { Face, Icon } from './kit';

// Safari gives its real version here, even though it freezes the iOS one. Chrome and others on iPhone say CriOS, FxiOS or EdgiOS.
const ua = navigator.userAgent, safari = /CriOS|FxiOS|EdgiOS|GSA/.test(ua) ? 0 : +(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
const Key = ({ children }: { children: ComponentChildren }) => <i class="keycap" aria-hidden="true">{children}</i>;
const ShareKey = () => <Key><Icon n="share" s={20} /></Key>;

/** The first tap depends on the iPhone's Safari. Checked against Apple's iPhone guide for iOS 26 and 27. */
const first = safari >= 27 ? { say: <>Tap <Key><Icon n="menu" s={20} /></Key> left of the address, then <b>Share</b></>, icon: 'the three lines' }
  : safari === 26 ? { say: <>Tap <Key>•••</Key> right of the address, then <b>Share</b></>, icon: 'the three dots' }
  : { say: <>Tap <ShareKey /> next to or below the address</>, icon: '' };

const older = safari > 0 && safari < 26;

/** What Safari shows: how to put the app on the Home Screen. Data typed in a Safari tab does not carry over, so this comes first. */
export const Install = ({ onSkip }: { onSkip: () => void }) => (
  <div class="screen setup safe">
    <main class="pad form install">
      <div class="split"><h1>Get {app.name} on your iPhone</h1><Face mood="chill" size={84} /></div>
      <ol>
        <li><b>1</b><span><p>{first.say}</p>{first.icon && <small>Can’t see {first.icon}? Tap the address once. If there’s a <Icon n="share" s={18} /> button, tap that instead.</small>}</span></li>
        <li><b>2</b><span><p>{older ? 'Scroll down the list' : <>Tap <b>View More</b> <Key><Icon n="more" s={20} /></Key> or scroll down</>}</p><small>It’s hiding under the apps and contacts.</small></span></li>
        <li><b>3</b><span><p>Tap <Key><Icon n="addhome" s={20} /></Key> <b>Add to Home Screen</b></p><small>Not in the list? Tap Edit Actions at the very bottom and add it.</small></span></li>
        <li><b>4</b><span><p>{older ? '' : <>Leave <b>Open as Web App</b> on, </>}{older ? 'Tap' : 'tap'} <b>Add</b></p><small>Then open {app.name} from your Home Screen, not from here.</small></span></li>
      </ol>
      <div class="foot"><p class="center small">Opened this inside Instagram or another app? Open it in Safari first.</p><button type="button" class="link onDark" onClick={onSkip}>Just let me look around</button></div>
    </main>
  </div>
);
