import { setupWorker } from 'msw/browser';
import { buildMockHandlers } from './handlers';

export const worker = setupWorker(...buildMockHandlers());
