// webmcp/tools.js: Fjord Table's two tools, as thin wrappers over the app's own code.
import { availability } from '../availability.js';
import { bookingPanel } from '../booking-panel.js';

const SEATING = ['window', 'indoor', 'terrace'];

export const searchAvailability = {
  name: 'search_availability',
  naturalLanguageProperties: {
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
  annotations: { effectHint: 'none' },
  },
  async execute({ date, partySize, time, seating }, { signal }) {
    let slots = await availability.search({ date, time, partySize, signal });
    if (SEATING.includes(seating)) slots = slots.filter((s) => s.seating.includes(seating));
    bookingPanel.showSlots(slots);                    // the person sees what the agent found
    return { date, partySize, slots: slots.map(({ time, seating }) => ({ time, seating })) };
  }
};

export const bookTable = {
  name: 'book_table',
  naturalLanguageProperties: {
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
  annotations: { effectHint: 'consequential' },
  },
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

// Transition registration, as in Listing 5.3. Write the specified tool:
// name, naturalLanguageProperties, execute. Register it on
// window.toolManager where present; in Chrome and Edge today, adapt it
// to the trial API on document.modelContext. Feature-detect the API,
// never the browser version.
export async function registerAgentTool(tool, options = {}) {
  const { signal, exposedToOrigins = [] } = options;
  if (window.toolManager?.registerTool) {
    return window.toolManager.registerTool({
      ...tool, exposedToOrigins, ...(signal ? { signal } : {}),
    });
  }
  const nl = tool.naturalLanguageProperties;
  if (!nl) throw new TypeError(`Tool "${tool.name}" is generic and has no trial equivalent`);
  const { title, description, inputSchema, outputSchema, annotations } = nl;
  return document.modelContext.registerTool({
    name: tool.name,
    ...(title ? { title } : {}),
    description, inputSchema, outputSchema,
    ...(annotations ? { annotations: trialAnnotations(annotations) } : {}),
    execute: tool.execute,
  }, { signal, exposedTo: exposedToOrigins });
}

function trialAnnotations(annotations) {
  return {
    readOnlyHint: annotations.effectHint === 'none',
    consequentialHint: annotations.effectHint === 'consequential',
    untrustedContentHint: annotations.outputTrustHint === 'untrusted',
    ...(annotations.audienceHint === 'developer' ? { debugging: true } : {}),
  };
}

export async function registerFjordTools({ signal }) {
  for (const tool of [searchAvailability, bookTable]) {
    await registerAgentTool(tool, { signal });
  }
  return [searchAvailability.name, bookTable.name];
}
