// webmcp/tools.js: Fjord Table's two tools, as thin wrappers over the app's own code.
import { availability } from '../availability.js';
import { bookingPanel } from '../booking-panel.js';

const SEATING = ['window', 'indoor', 'terrace'];

export const searchAvailability = {
  name: 'search_availability',
  title: 'Search available tables',
  description: 'Find open tables at Fjord Table for a date and party size. ' +
    'Returns up to five time slots near the preferred time. Does not book anything.',
  inputSchema: {
    type: 'object',
    properties: {
      date: { type: 'string', description: 'Visit date, YYYY-MM-DD' },
      partySize: { type: 'integer', minimum: 1, maximum: 12 },
      time: { type: 'string', description: 'Preferred time, 24h HH:MM' },
      seating: { type: 'string', enum: SEATING }
    },
    required: ['date', 'partySize']
  },
  outputSchema: {
    type: 'object',
    properties: {
      date: { type: 'string' },
      partySize: { type: 'integer' },
      slots: { type: 'array', items: {
        type: 'object', properties: {
          time: { type: 'string' },
          seating: { type: 'array', items: { type: 'string' } }
        }, required: ['time', 'seating']
      } }
    },
    required: ['date', 'partySize', 'slots']
  },
  annotations: { readOnlyHint: true },
  async execute({ date, partySize, time, seating }, { signal }) {
    let slots = await availability.search({ date, time, partySize, signal });
    if (SEATING.includes(seating)) slots = slots.filter((s) => s.seating.includes(seating));
    bookingPanel.showSlots(slots);                    // the person sees what the agent found
    return { date, partySize, slots: slots.map(({ time, seating }) => ({ time, seating })) };
  }
};

export const bookTable = {
  name: 'book_table',
  title: 'Book a table',
  description: 'Book a slot returned by search_availability. Opens the filled-in ' +
    'booking form for the guest to confirm. Returns the status and, if booked, a reference.',
  inputSchema: {
    type: 'object',
    properties: {
      date: { type: 'string', description: 'Visit date, YYYY-MM-DD' },
      time: { type: 'string', description: 'Slot time from search_availability, HH:MM' },
      partySize: { type: 'integer', minimum: 1, maximum: 12 },
      seating: { type: 'string', enum: [...SEATING, 'no preference'] },
      notes: { type: 'string', description: 'Allergies or occasion, in the guest’s words' }
    },
    required: ['date', 'time', 'partySize']
  },
  outputSchema: {
    type: 'object',
    properties: {
      status: { enum: ['error', 'refused', 'booked', 'cancelled_by_user'] },
      code: { type: 'string' }, message: { type: 'string' },
      reference: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' }
    },
    required: ['status'],
    oneOf: [
      { properties: { status: { const: 'error' } }, required: ['code', 'message'] },
      { properties: { status: { const: 'refused' } }, required: ['code', 'message'] },
      { properties: { status: { const: 'booked' } }, required: ['reference', 'date', 'time'] },
      { properties: { status: { const: 'cancelled_by_user' } }, required: ['message'] }
    ]
  },
  annotations: { consequentialHint: true },
  async execute(input, { signal }) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? '') || !/^\d{2}:\d{2}$/.test(input.time ?? '')
        || !Number.isInteger(input.partySize) || input.partySize < 1 || input.partySize > 12) {
      return { status: 'error', code: 'INVALID_INPUT',
               message: 'Use date YYYY-MM-DD, time HH:MM and a partySize from 1 to 12.' };
    }
    const slot = await availability.find(input, { signal });
    if (!slot) return { status: 'refused', code: 'SLOT_UNAVAILABLE',
                        message: 'That slot is gone. Call search_availability and ask the guest.' };
    const outcome = await bookingPanel.confirmWithUser({ ...input, slot }, { signal });
    return outcome.confirmed
      ? { status: 'booked', reference: outcome.reference, date: input.date, time: slot.time }
      : { status: 'cancelled_by_user', message: 'The guest closed the booking form without confirming. Nothing was booked.' };
  }
};

// Transition registration: specified API first
// (window.toolManager.registerTool(tool), one argument, agent fields
// under naturalLanguageProperties), outgoing trial API
// (document.modelContext, flat) as fallback. Feature-detect the
// surface, never the browser version.
function specifiedAnnotations(annotations) {
  if (!annotations) return undefined;
  const out = {};
  if (annotations.effectHint !== undefined) out.effectHint = annotations.effectHint;
  else if (annotations.consequentialHint) out.effectHint = 'consequential';
  else if (annotations.readOnlyHint) out.effectHint = 'none';
  if (annotations.outputTrustHint !== undefined) out.outputTrustHint = annotations.outputTrustHint;
  else if (annotations.untrustedContentHint) out.outputTrustHint = 'untrusted';
  if (annotations.audienceHint !== undefined) out.audienceHint = annotations.audienceHint;
  else if (annotations.debugging) out.audienceHint = 'developer';
  return Object.keys(out).length ? out : undefined;
}

export async function registerAgentTool(tool, options = {}) {
  const nlp = tool.naturalLanguageProperties ?? {};
  const title = tool.title ?? nlp.title;
  const description = tool.description ?? nlp.description;
  const inputSchema = tool.inputSchema ?? nlp.inputSchema;
  const outputSchema = tool.outputSchema ?? nlp.outputSchema;
  const annotations = tool.annotations ?? nlp.annotations;
  // Specified API first: one argument, signal/exposedToOrigins inside
  // the tool, enum annotations. Trial fallback: flat tool + options.
  if (typeof window.toolManager?.registerTool === 'function') {
    if (!description || !inputSchema || !outputSchema) {
      throw new TypeError(
        `Tool "${tool.name}" needs description, inputSchema and outputSchema ` +
        'to be exposed to the browser agent');
    }
    const signal = options.signal ?? tool.signal;
    const exposedToOrigins = options.exposedToOrigins ?? options.exposedTo
      ?? tool.exposedToOrigins;
    const specified = specifiedAnnotations(annotations);
    return window.toolManager.registerTool({
      name: tool.name,
      naturalLanguageProperties: {
        ...(title === undefined ? {} : { title }),
        description, inputSchema, outputSchema,
        ...(specified === undefined ? {} : { annotations: specified }),
      },
      execute: tool.execute,
      ...(exposedToOrigins === undefined ? {} : { exposedToOrigins }),
      ...(signal === undefined ? {} : { signal }),
    });
  }
  return document.modelContext.registerTool(
    { name: tool.name, title, description, inputSchema, outputSchema,
      annotations, execute: tool.execute },
    { signal: options.signal ?? tool.signal,
      exposedTo: options.exposedTo ?? options.exposedToOrigins
        ?? tool.exposedToOrigins });
}

export async function registerFjordTools({ signal }) {
  for (const tool of [searchAvailability, bookTable]) {
    await registerAgentTool(tool, { signal });
  }
  return [searchAvailability.name, bookTable.name];
}
