import { track } from '../../analytics';
import { FREE_UNLIMITED, PAYWALL, SAFARI_ROUNDS } from '../../game/config';
import { UI_ICONS } from '../../theme/icons';
import type { App, Screen } from '../app';
import { h, svg } from '../dom';

/**
 * Shown when the free unlimited safaris are used up. The button opens the
 * payment link (PAYWALL.checkoutUrl); the payment page sends the player back
 * with #unlocked=<code>, which app.ts turns into an unlock on this device.
 */
export function paywallScreen(app: App): Screen {
  const ready = !!PAYWALL.checkoutUrl;
  const el = h(
    'main',
    { class: 'centered' },
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Home', onclick: () => app.go('home') }, svg(UI_ICONS.back)),
      h('span', { class: 'label' }, 'Unlimited'),
      app.soundToggle(),
    ),
    h(
      'section',
      { class: 'panel center paywall' },
      h('p', { class: 'label' }, 'Unlimited safaris'),
      h('h2', null, 'Keep exploring'),
      h(
        'p',
        { class: 'muted' },
        `You’ve played your ${FREE_UNLIMITED} free unlimited safaris. Unlock unlimited play for a one-time ${PAYWALL.price}: as many ${SAFARI_ROUNDS}-prompt safaris as you like, any time.`,
      ),
      h('p', { class: 'price' }, PAYWALL.price, h('span', { class: 'muted' }, ' one-time')),
      ready
        ? h('a', { class: 'btn primary', href: PAYWALL.checkoutUrl, autofocus: true, rel: 'noopener', onclick: () => track('paywall-checkout') }, `Unlock for ${PAYWALL.price}`)
        : h('button', { class: 'btn primary', type: 'button', disabled: true }, 'Payments coming soon'),
      h('p', { class: 'muted small' }, 'Today’s safari and the archive stay free.'),
      h(
        'div',
        { class: 'actions' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => app.playToday() }, 'Play today’s safari'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => app.go('archive') }, 'Open the archive'),
      ),
    ),
  );
  return { el };
}
