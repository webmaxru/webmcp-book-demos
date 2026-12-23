// Supportly help widget: tools for the embedding page's agent.
// Runs inside https://widget.supportly.example/embed.html.
import { helpdesk } from './helpdesk-api.js';
import { confirmTicket } from './widget-ui.js';

// Which origins each customer has registered with Supportly.
const CUSTOMER_ORIGINS = {
  ledgerly: ['https://app.ledgerly.example'],
};

// Dual-shape registration, as in Listing 5.3. Write the tool flat.
// Feature-detect window.toolManager and regroup under
// naturalLanguageProperties there. Chrome's trial shape takes the flat
// dictionary on document.modelContext. Missing description, inputSchema
// or outputSchema throws. No schema is synthesized (Chapter 11).
async function registerAgentTool(tool, options) {
  if (window.toolManager?.registerTool) {
    const { name, title, description, inputSchema, outputSchema,
            annotations, execute } = tool;
    if (!description || !inputSchema || !outputSchema) {
      throw new TypeError(
        `Tool "${name}" needs description, inputSchema and outputSchema ` +
        'to be exposed to an agent in the toolManager shape');
    }
    return window.toolManager.registerTool({
      name,
      execute,
      naturalLanguageProperties: {
        ...(title ? { title } : {}),
        description, inputSchema, outputSchema,
        ...(annotations ? { annotations } : {}),
      },
    }, options);
  }
  return document.modelContext.registerTool(tool, options);
}

export async function registerWidgetTools(signal) {
  if (!('toolManager' in window) && !('modelContext' in document)) {
    return 'unsupported';
  }

  const customer = new URLSearchParams(location.search).get('customer');
  const exposedTo = CUSTOMER_ORIGINS[customer] ?? [];   // ①

  try {
    await registerAgentTool({
      name: 'search_articles',
      title: 'Search help articles',
      description:
        'Search the Supportly help centre for articles that answer a ' +
        'question about the product. Returns titles, links and a short excerpt.',
      inputSchema: {
        type: 'object',
        properties: { query: { type: 'string', maxLength: 200 } },
        required: ['query'],
      },
      outputSchema: {
        type: 'object',
        properties: {
          status: { enum: ['error'] },
          code: { type: 'string' }, message: { type: 'string' },
          articles: { type: 'array', items: { type: 'object' } },
        },
      },
      annotations: { readOnlyHint: true },
      async execute({ query }) {
        if (typeof query !== 'string' || !query.trim()) {
          return { status: 'error', code: 'INVALID_INPUT',
                   message: 'Provide "query" as a non-empty string.' };
        }
        return { articles: await helpdesk.search(query.slice(0, 200)) };
      },
    }, { signal, exposedTo });                                   // ②

    await registerAgentTool({
      name: 'create_ticket',
      title: 'Open a support ticket',
      description:
        'Open a support ticket with the Supportly team on the user\'s behalf. ' +
        'The user reviews and sends it in the help widget. Returns the ticket ID.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string', maxLength: 120 },
          body: { type: 'string', maxLength: 4000 },
          priority: { type: 'string', enum: ['low', 'normal', 'high'] },
        },
        required: ['subject', 'body', 'priority'],
      },
      outputSchema: {
        type: 'object',
        properties: {
          status: { enum: ['error', 'cancelled_by_user', 'created'] },
          code: { type: 'string' }, message: { type: 'string' },
          ticketId: { type: 'string' },
        },
        required: ['status'],
      },
      annotations: { consequentialHint: true },
      async execute({ subject, body, priority }, { signal }) {
        if (!subject?.trim() || !body?.trim()) {
          return { status: 'error', code: 'INVALID_INPUT',
                   message: 'Provide a non-empty "subject" and "body".' };
        }
        if (!['low', 'normal', 'high'].includes(priority)) {
          return { status: 'error', code: 'INVALID_INPUT',
                   message: '"priority" must be low, normal or high.' };
        }
        const draft = { subject: subject.slice(0, 120), body: body.slice(0, 4000), priority };
        const sent = await confirmTicket(draft, signal);          // ③
        if (!sent) {
          return { status: 'cancelled_by_user',
                   message: 'The user closed the ticket form without sending it.' };
        }
        const ticket = await helpdesk.createTicket(draft);
        return { status: 'created', ticketId: ticket.id };
      },
    }, { signal, exposedTo });

    await registerAgentTool({
      name: 'get_ticket_status',
      title: 'Check a support ticket',
      description:
        'Get the status and latest reply of a Supportly ticket by its ID ' +
        '(for example SUP-1042).',
      inputSchema: {
        type: 'object',
        properties: { ticketId: { type: 'string', pattern: '^SUP-[0-9]+$' } },
        required: ['ticketId'],
      },
      outputSchema: {
        type: 'object',
        properties: {
          status: { enum: ['error'] },
          code: { type: 'string' }, message: { type: 'string' },
          ticketId: { type: 'string' }, ticketState: { type: 'string' },
          latestReply: { type: 'string' },
        },
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },  // ④
      async execute({ ticketId }) {
        if (!/^SUP-[0-9]+$/.test(ticketId ?? '')) {
          return { status: 'error', code: 'INVALID_INPUT',
                   message: '"ticketId" looks like SUP-1042.' };
        }
        const ticket = await helpdesk.getTicket(ticketId);
        if (!ticket) {
          return { status: 'error', code: 'TICKET_NOT_FOUND',
                   message: `No ticket ${ticketId} on this account.` };
        }
        // The ticket's own state is ticketState, so status stays free for outcomes.
        return { ticketId, ticketState: ticket.status, latestReply: ticket.latestReply };
      },
    }, { signal, exposedTo });

    return 'registered';
  } catch (err) {
    if (err.name === 'NotAllowedError') return 'blocked';         // ⑤
    throw err;
  }
}
