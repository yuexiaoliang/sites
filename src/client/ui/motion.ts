const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// Each element owns its transitions, so repeated input replaces old feedback.
const motionChannels = new WeakMap<Element, Map<string, Animation>>(),
  activeMotions = new Set<Animation>();

function animate(
  element: Element | null,
  frames: Keyframe[],
  duration = 240,
  { delay = 0, channel = 'motion' } = {},
) {
  if (!element?.animate) return Promise.resolve();
  const channels = motionChannels.get(element) || new Map();
  motionChannels.set(element, channels);
  channels.get(channel)?.cancel();
  if (reducedMotion.matches) return Promise.resolve();
  const animation = element.animate(frames, {
    duration,
    delay,
    fill: 'backwards',
    easing: 'cubic-bezier(.22,1,.36,1)',
  });
  channels.set(channel, animation);
  activeMotions.add(animation);
  return animation.finished
    .catch(() => {})
    .finally(() => {
      activeMotions.delete(animation);
      if (channels.get(channel) === animation) channels.delete(channel);
    });
}
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) activeMotions.forEach((animation) => animation.cancel());
});

function onScreen(node: Element) {
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.bottom > 0 && rect.top < innerHeight;
}

function reveal(nodes: Iterable<Element>, { distance = 5, stagger = 18, delay = 0 } = {}) {
  if (reducedMotion.matches) return;
  [...nodes]
    .filter(onScreen)
    .slice(0, 12)
    .forEach((node, index) => {
      animate(
        node,
        [
          { opacity: 0, translate: `0 ${distance}px` },
          { opacity: 1, translate: '0 0' },
        ],
        220,
        { delay: delay + Math.min(index * stagger, 72), channel: 'reveal' },
      );
    });
}

function setText(node: Element, text: string, feedback = false) {
  if (node.textContent === String(text)) return;
  node.textContent = text;
  if (feedback && onScreen(node))
    animate(
      node,
      [
        { opacity: 0.35, translate: '0 3px' },
        { opacity: 1, translate: '0 0' },
      ],
      190,
    );
}

function cancelMotion(node: Element, channel: string) {
  motionChannels.get(node)?.get(channel)?.cancel();
}

export { animate, cancelMotion, onScreen, reducedMotion, reveal, setText };
