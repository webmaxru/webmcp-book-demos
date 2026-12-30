// Supportly widget, served from https://widget.supportly.example
import { checkArgs, ToolInputError } from './guards.js';
import { shapeArticles } from './result-shaping.js';
import { helpCenter, tickets, ticketDialog } from './widget-app.js';
import { registerAgentTool } from './agent-tools.js';

const HOST = 'https://app.ledgerly.example';   // the one embedder we trust

// Chapter 11's result shape: a recoverable failure is a value, not a throw.
const invalid = (err) => ({ status: 'error', code: 'INVALID_ARGUMENT', message: err.message });

export async function registerSupportTools(signal) {
  if (!('toolManager' in window) && !('modelContext' in document)) return;

  // Read-only, and its output is written by strangers: say both.
  await registerAgentTool({
    name: 'search_articles',
    naturalLanguageProperties: {
    title: 'Search help articles',
    description: 'Search Supportly help articles and community answers. Read-only.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', maxLength: 200 } },
      required: ['query'],
      additionalProperties: false
    },
    outputSchema: { type: 'object', properties: { status: { type: 'string' }, articles: { type: 'array' } } },
    annotations: { effectHint: 'none', outputTrustHint: 'untrusted' },
    },
    async execute(input) {
      try {
        const { query } = checkArgs(input, { query: { required: true, maxLength: 200 } });
        return shapeArticles(await helpCenter.search(query));
      } catch (err) {
        if (err instanceof ToolInputError) return invalid(err);
        throw err;
      }
    }
  }, { signal, exposedToOrigins: [HOST] });

  await registerAgentTool({
    name: 'get_ticket_status',
    naturalLanguageProperties: {
    title: 'Check a ticket',
    description: 'Get the status of one of the signed-in user\'s support tickets by ID.',
    inputSchema: {
      type: 'object',
      properties: { ticketId: { type: 'string', pattern: '^SUP-[0-9]{1,8}$' } },
      required: ['ticketId'],
      additionalProperties: false
    },
    outputSchema: { type: 'object', properties: { status: { type: 'string' }, ticketId: { type: 'string' }, ticketState: { type: 'string' }, updated: { type: 'string' } } },
    annotations: { effectHint: 'none' },
    },
    async execute(input) {
      try {
        const { ticketId } = checkArgs(input, { ticketId: { required: true, maxLength: 12 } });
        const t = tickets.get(ticketId);
        if (!t) {
          return { status: 'error', code: 'TICKET_NOT_FOUND',
                   message: `No ticket ${ticketId} on this account. Check the ID with the user.` };
        }
        return { ticketId, ticketState: t.state, updated: t.updated };
      } catch (err) {
        if (err instanceof ToolInputError) return invalid(err);
        throw err;
      }
    }
  }, { signal, exposedToOrigins: [HOST] });

  // Consequential, and NOT exposed to the embedder: only an agent working
  // with this frame directly can call it, and the user confirms in our UI.
  await registerAgentTool({
    name: 'create_ticket',
    naturalLanguageProperties: {
    title: 'Open a support ticket',
    description: 'Open a support ticket. The user reviews and sends it in the widget.',
    inputSchema: {
      type: 'object',
      properties: {
        subject:  { type: 'string', maxLength: 120 },
        body:     { type: 'string', maxLength: 4000 },
        priority: { type: 'string', enum: ['low', 'normal', 'high'] }
      },
      required: ['subject', 'body'],
      additionalProperties: false
    },
    outputSchema: { type: 'object', properties: { status: { type: 'string' }, ticketId: { type: 'string' } }, required: ['status'] },
    annotations: { effectHint: 'consequential' },
    },
    async execute(input, { signal: call }) {
      let args;
      try {
        args = checkArgs(input, {
          subject:  { required: true, maxLength: 120 },
          body:     { required: true, maxLength: 4000 },
          priority: { maxLength: 6, enum: ['low', 'normal', 'high'] }
        });
      } catch (err) {
        if (err instanceof ToolInputError) return invalid(err);
        throw err;
      }
      const sent = await ticketDialog.review(args, { signal: call });
      return sent
        ? { status: 'created', ticketId: sent.id }
        : { status: 'cancelled_by_user', message: 'The user closed the ticket form without sending it.' };
    }
  }, { signal });
}
