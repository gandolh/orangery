// What a jsdom test needs before ui-sdk's popups render, from ui-sdk's testing docs: jsdom has no popover API and
// no animations. These don't exercise native popup behaviour; the browser tests do.
HTMLElement.prototype.showPopover ??= function showPopover() {};
HTMLElement.prototype.hidePopover ??= function hidePopover() {};
Element.prototype.getAnimations ??= () => [];
document.head.append(
  Object.assign(document.createElement("style"), { textContent: "[popover] { display: block !important }" }),
);
