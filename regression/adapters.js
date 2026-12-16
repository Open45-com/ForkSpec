// Illustrative checkout implementations. Both use an inclusive minimum for all shoppers.
export function beforeDiscount({ threshold, cart }) {
  const eligible = cart.subtotal >= threshold;
  const shipping = eligible ? 0 : cart.shipping;
  return { eligible, shipping, total: cart.subtotal - cart.coupon + shipping };
}

export function afterDiscount({ threshold, cart }) {
  const net = cart.subtotal - cart.coupon;
  const eligible = net >= threshold;
  const shipping = eligible ? 0 : cart.shipping;
  return { eligible, shipping, total: net + shipping };
}
