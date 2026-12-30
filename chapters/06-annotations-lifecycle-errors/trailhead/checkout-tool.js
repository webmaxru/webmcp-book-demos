import { cart, orders } from './store.js';
import { confirmCheckout } from './ui.js';
import { registerAgentTool } from './agent-tools.js';

export function registerCheckoutTool(signal) {
  return registerAgentTool({
    name: 'checkout',
    naturalLanguageProperties: {
    title: 'Check out',
    description:
      'Check out the current cart. Trailhead shows the order summary and the user ' +
      'must press "Place order" on the page; the tool waits for that. Returns the ' +
      'order ID, or status "cancelled_by_user" if the user cancels.',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object', properties: { status: { type: 'string' }, code: { type: 'string' }, message: { type: 'string' }, orderId: { type: 'string' }, total: { type: 'number' } }, required: ['status'] },
    annotations: { effectHint: 'consequential' },                          // ①
    },
    async execute(_input, { signal }) {
      const summary = cart.snapshot();
      if (summary.lines.length === 0) {
        return { status: 'error', code: 'EMPTY_CART',
                 message: 'The cart is empty. Add items with add_to_cart first.' };
      }
      // The user decides, in Trailhead's own dialog. Cancelling the call closes it.
      const confirmed = await confirmCheckout(summary, { signal });   // ②
      if (!confirmed) {
        return { status: 'cancelled_by_user', message: 'The user cancelled checkout. Nothing was ordered.' };
      }
      signal.throwIfAborted();          // last check before the irreversible step ③
      const order = await orders.place(summary);
      return { status: 'placed', orderId: order.id, total: order.total };
    }
  }, { signal });
}
