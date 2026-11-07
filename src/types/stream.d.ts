/**
 * Strict TypeScript protocol contracts for the Dodado Real-Time Event Stream.
 * Covers bidirectional WebSocket wire protocol, sequence-stamped events,
 * optimistic deletion tombstones, and runtime stream telemetry metrics.
 */

export type StreamSeverity = 'info' | 'warn' | 'error' | 'success' | 'debug';

export type StreamCategory = 'task' | 'chrono' | 'sync' | 'security' | 'ai';

export interface StreamEvent {
  id: string;
  seq: number;
  timestamp: number;
  isoTime: string;
  category: StreamCategory;
  severity: StreamSeverity;
  source: string;
  action: string;
  latencyMs: number;
  payload: Record<string, unknown>;
}

export type ClientMessageType =
  | 'subscribe'
  | 'delete_row'
  | 'seed_demo'
  | 'clear'
  | 'ping';

export interface ClientMessage {
  type: ClientMessageType;
  requestId: string;
  eventId?: string;
  seedCount?: number;
  sinceSeq?: number;
}

export type ServerMessageType =
  | 'snapshot'
  | 'event'
  | 'deleted'
  | 'delete_ack'
  | 'delete_nack'
  | 'pong'
  | 'error';

export interface ServerMessage {
  type: ServerMessageType;
  requestId?: string;
  seq: number;
  timestamp: number;
  events?: StreamEvent[];
  event?: StreamEvent;
  deletedId?: string;
  success?: boolean;
  error?: string;
  metrics?: StreamMetrics;
}

export interface TombstoneRecord {
  id: string;
  timestamp: number;
  seq: number;
  optimisticUntil: number;
  originalEvent: StreamEvent;
}

export interface StreamMetrics {
  connectedClients: number;
  totalEventsReceived: number;
  eventsPerSecond: number;
  bufferSize: number;
  heapUsedBytes: number;
  activeTombstones: number;
}

export type StreamState =
  | 'empty'
  | 'skeleton'
  | 'streaming'
  | 'optimistic'
  | 'degraded'
  | 'error';
